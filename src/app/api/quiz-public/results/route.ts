import { apiError, apiSuccess } from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { normalizeEgyptianPhone } from "@/lib/phoneUtils";
import type {
  GradingStatus,
  PublicAttemptResultDTO,
  QuestionType,
  QuizOption,
  ResultVisibility,
} from "@/types/quiz";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawPhone = searchParams.get("phone") || "";
    const normalizedPhone = normalizeEgyptianPhone(rawPhone);

    if (!normalizedPhone) {
      return apiError("يرجى إدخال رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01)", 400);
    }

    const participant = await db.quizParticipant.findUnique({
      where: { phone: normalizedPhone },
      include: {
        grade: { select: { id: true, name: true } },
        attempts: {
          orderBy: { submittedAt: "desc" },
          include: {
            quiz: {
              select: {
                id: true,
                title: true,
                categoryType: true,
                resultVisibility: true,
              },
            },
            answers: {
              include: {
                question: {
                  include: {
                    section: { select: { order: true } },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!participant) {
      return apiSuccess({
        found: false,
        phone: normalizedPhone,
        participant: null,
        attempts: [],
      });
    }

    const formattedAttempts: PublicAttemptResultDTO[] =
      participant.attempts.map((attempt) => {
        const visibility = attempt.quiz.resultVisibility as ResultVisibility;

        if (visibility === "AFTER_MANUAL_RELEASE") {
          return {
            attemptId: attempt.id,
            quizId: attempt.quiz.id,
            quizTitle: attempt.quiz.title,
            attemptNumber: attempt.attemptNumber,
            submittedAt: attempt.submittedAt.toISOString(),
            timeSpentSeconds: attempt.timeSpentSeconds,
            resultVisibility: visibility,
            gradingStatus: attempt.gradingStatus as GradingStatus,
          };
        }

      const includeAnswers = visibility === "IMMEDIATE_WITH_ANSWERS";
      const getOrderKey = (ans: (typeof attempt.answers)[number]) => {
        const snap = ans.questionSnapshot as {
          sectionOrder?: number;
          questionOrder?: number;
        } | null;
        return {
          sec: ans.question?.section?.order ?? snap?.sectionOrder ?? 9999,
          q: ans.question?.order ?? snap?.questionOrder ?? 9999,
        };
      };
      const orderedAnswers = [...attempt.answers].sort((a, b) => {
        const ka = getOrderKey(a);
        const kb = getOrderKey(b);
        return ka.sec - kb.sec || ka.q - kb.q;
      });

      const reviewAnswers = includeAnswers
        ? orderedAnswers.map((ans) => {
            const snapshot = (ans.questionSnapshot as {
              prompt?: string;
              type?: QuestionType;
              imageUrl?: string | null;
              options?: QuizOption[];
              correctAnswers?: string[];
              explanation?: string | null;
            } | null) ?? {};

            return {
              id: ans.id,
              questionId: ans.questionId,
              prompt: ans.question?.prompt ?? snapshot.prompt ?? "",
              type: (ans.question?.type ?? snapshot.type ?? "SINGLE_CHOICE") as QuestionType,
              imageUrl: ans.question?.imageUrl ?? snapshot.imageUrl ?? null,
              options:
                (ans.question?.options as unknown as QuizOption[]) ??
                snapshot.options ??
                [],
              selectedOptions: ans.selectedOptions,
              textAnswer: ans.textAnswer,
              isCorrect: ans.isCorrect,
              pointsAwarded: ans.pointsAwarded,
              maxPoints: ans.maxPoints,
              isManuallyGraded: ans.isManuallyGraded,
              feedback: ans.feedback,
              correctAnswers:
                ans.question?.correctAnswers ?? snapshot.correctAnswers ?? [],
              explanation:
                ans.question?.explanation ?? snapshot.explanation ?? null,
            };
          })
        : undefined;

        return {
          attemptId: attempt.id,
          quizId: attempt.quiz.id,
          quizTitle: attempt.quiz.title,
          attemptNumber: attempt.attemptNumber,
          submittedAt: attempt.submittedAt.toISOString(),
          timeSpentSeconds: attempt.timeSpentSeconds,
          resultVisibility: visibility,
          gradingStatus: attempt.gradingStatus as GradingStatus,
          autoScore: attempt.autoScore,
          manualScore: attempt.manualScore,
          totalScore: attempt.totalScore,
          maxScore: attempt.maxScore,
          percentage: attempt.percentage,
          teacherFeedback: attempt.teacherFeedback,
          ...(reviewAnswers && { answers: reviewAnswers }),
        };
      });

    const visibleScores = formattedAttempts.filter(
      (a) => typeof a.percentage === "number",
    );
    const averagePercentage =
      visibleScores.length > 0
        ? Math.round(
            (visibleScores.reduce((s, a) => s + (a.percentage ?? 0), 0) /
              visibleScores.length) *
              10,
          ) / 10
        : null;

    return apiSuccess({
      found: true,
      phone: normalizedPhone,
      participant: {
        id: participant.id,
        name: participant.name,
        phone: participant.phone,
        grade: participant.grade,
        totalAttempts: participant.attempts.length,
        averagePercentage,
      },
      attempts: formattedAttempts,
    });
  } catch (error) {
    console.error("Error fetching public quiz results:", error);
    return apiError("حدث خطأ أثناء البحث عن النتائج", 500);
  }
}
