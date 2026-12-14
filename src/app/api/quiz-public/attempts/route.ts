import { apiError, apiSuccess, apiValidationError } from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { normalizeEgyptianPhone } from "@/lib/phoneUtils";
import {
  gradeQuestionAnswer,
  recalculateAttemptTotals,
} from "@/lib/quizGrading";
import type { QuestionType, QuizOption } from "@/types/quiz";
import type { Prisma } from "@prisma/client";
import { z } from "zod";

const submitAttemptSchema = z.object({
  quizId: z.string().min(1, "معرف الاختبار مطلوب"),
  name: z.string().trim().min(2, "يرجى كتابة اسمك بالكامل"),
  phone: z.string().min(1, "رقم التليفون مطلوب"),
  parentPhone: z.string().optional().nullable(),
  startedAt: z.string().datetime().optional().nullable(),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        selectedOptions: z.array(z.string()).optional().default([]),
        textAnswer: z.string().optional().nullable(),
      }),
    )
    .default([]),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = submitAttemptSchema.safeParse(body);
    if (!parsed.success) {
      return apiValidationError(parsed.error.issues);
    }

    const data = parsed.data;
    const normalizedPhone = normalizeEgyptianPhone(data.phone);
    if (!normalizedPhone) {
      return apiError("يرجى إدخال رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01)", 400);
    }

    let normalizedParentPhone: string | null = null;
    if (data.parentPhone && data.parentPhone.trim() !== "") {
      normalizedParentPhone = normalizeEgyptianPhone(data.parentPhone);
      if (!normalizedParentPhone) {
        return apiError("رقم واتساب ولي الأمر غير صحيح (يجب أن يبدأ بـ 01)", 400);
      }
    }

    const quiz = await db.quiz.findUnique({
      where: { id: data.quizId },
      include: {
        questions: {
          orderBy: { order: "asc" },
        },
      },
    });

    if (!quiz || !quiz.isVisible || quiz.status !== "PUBLISHED") {
      return apiError("الاختبار غير متاح حالياً", 404);
    }

    if (quiz.mode !== "NATIVE") {
      return apiError("هذا الاختبار غير مخصص للتسليم هنا", 400);
    }

    const answerInputMap = new Map(
      data.answers.map((a) => [a.questionId, a]),
    );

    const startedAtDate = data.startedAt ? new Date(data.startedAt) : new Date();
    const submittedAtDate = new Date();
    const timeSpentSeconds = Math.max(
      0,
      Math.round((submittedAtDate.getTime() - startedAtDate.getTime()) / 1000),
    );

    const result = await db.$transaction(async (tx) => {
      const participant = await tx.quizParticipant.upsert({
        where: { phone: normalizedPhone },
        update: {
          name: data.name,
          ...(normalizedParentPhone !== null && {
            parentPhone: normalizedParentPhone,
          }),
          ...(quiz.gradeId && { gradeId: quiz.gradeId }),
        },
        create: {
          phone: normalizedPhone,
          name: data.name,
          parentPhone: normalizedParentPhone,
          gradeId: quiz.gradeId ?? null,
        },
      });

      const previousAttemptsCount = await tx.quizAttempt.count({
        where: {
          quizId: quiz.id,
          participantId: participant.id,
        },
      });

      if (
        quiz.maxAttempts > 0 &&
        previousAttemptsCount >= quiz.maxAttempts
      ) {
        return { limitExceeded: true as const };
      }

      const gradedRows = quiz.questions.map((q) => {
        const input = answerInputMap.get(q.id);
        const selectedOptions = input?.selectedOptions ?? [];
        const textAnswer = input?.textAnswer ?? null;

        const outcome = gradeQuestionAnswer(
          {
            id: q.id,
            type: q.type as QuestionType,
            points: q.points,
            correctAnswers: q.correctAnswers,
          },
          { selectedOptions, textAnswer },
        );

        return {
          question: q,
          selectedOptions,
          textAnswer,
          outcome,
        };
      });

      const totals = recalculateAttemptTotals(
        gradedRows.map((row) => ({
          pointsAwarded: row.outcome.pointsAwarded,
          maxPoints: row.outcome.maxPoints,
          isManuallyGraded: false,
          type: row.question.type as QuestionType,
          hasAcceptedAnswers: row.question.correctAnswers.length > 0,
        })),
      );

      const attempt = await tx.quizAttempt.create({
        data: {
          quizId: quiz.id,
          participantId: participant.id,
          attemptNumber: previousAttemptsCount + 1,
          startedAt: startedAtDate,
          submittedAt: submittedAtDate,
          timeSpentSeconds,
          autoScore: totals.autoScore,
          manualScore: totals.manualScore,
          totalScore: totals.totalScore,
          maxScore: totals.maxScore,
          percentage: totals.percentage,
          gradingStatus: totals.gradingStatus,
          answers: {
            create: gradedRows.map((row) => ({
              questionId: row.question.id,
              questionSnapshot: {
                prompt: row.question.prompt,
                type: row.question.type,
                imageUrl: row.question.imageUrl,
                options: row.question.options,
                correctAnswers: row.question.correctAnswers,
                explanation: row.question.explanation,
              } as unknown as Prisma.InputJsonValue,
              selectedOptions: row.selectedOptions,
              textAnswer: row.textAnswer,
              isCorrect: row.outcome.isCorrect,
              pointsAwarded: row.outcome.pointsAwarded,
              maxPoints: row.outcome.maxPoints,
              isManuallyGraded: false,
            })),
          },
        },
        include: {
          answers: true,
        },
      });

      return { limitExceeded: false as const, attempt, gradedRows };
    });

    if (result.limitExceeded) {
      return apiError(
        "لقد استنفدت الحد الأقصى لعدد المحاولات المسموح بها في هذا الاختبار",
        409,
      );
    }

    const { attempt, gradedRows } = result;
    const visibility = quiz.resultVisibility;

    if (visibility === "AFTER_MANUAL_RELEASE") {
      return apiSuccess(
        {
          attemptId: attempt.id,
          quizId: quiz.id,
          quizTitle: quiz.title,
          attemptNumber: attempt.attemptNumber,
          submittedAt: attempt.submittedAt.toISOString(),
          timeSpentSeconds: attempt.timeSpentSeconds,
          resultVisibility: visibility,
          gradingStatus: attempt.gradingStatus,
        },
        201,
      );
    }

    const includeAnswers = visibility === "IMMEDIATE_WITH_ANSWERS";

    const reviewAnswers = includeAnswers
      ? attempt.answers.map((ans) => {
          const matched = gradedRows.find(
            (r) => r.question.id === ans.questionId,
          );
          const q = matched?.question;
          return {
            id: ans.id,
            questionId: ans.questionId,
            prompt: q?.prompt ?? "",
            type: (q?.type ?? "SINGLE_CHOICE") as QuestionType,
            imageUrl: q?.imageUrl ?? null,
            options: ((q?.options as unknown as QuizOption[]) ?? []),
            selectedOptions: ans.selectedOptions,
            textAnswer: ans.textAnswer,
            isCorrect: ans.isCorrect,
            pointsAwarded: ans.pointsAwarded,
            maxPoints: ans.maxPoints,
            isManuallyGraded: ans.isManuallyGraded,
            feedback: ans.feedback,
            correctAnswers: q?.correctAnswers ?? [],
            explanation: q?.explanation ?? null,
          };
        })
      : undefined;

    return apiSuccess(
      {
        attemptId: attempt.id,
        quizId: quiz.id,
        quizTitle: quiz.title,
        attemptNumber: attempt.attemptNumber,
        submittedAt: attempt.submittedAt.toISOString(),
        timeSpentSeconds: attempt.timeSpentSeconds,
        resultVisibility: visibility,
        gradingStatus: attempt.gradingStatus,
        autoScore: attempt.autoScore,
        manualScore: attempt.manualScore,
        totalScore: attempt.totalScore,
        maxScore: attempt.maxScore,
        percentage: attempt.percentage,
        teacherFeedback: attempt.teacherFeedback,
        ...(reviewAnswers && { answers: reviewAnswers }),
      },
      201,
    );
  } catch (error) {
    console.error("Error submitting quiz attempt:", error);
    return apiError("حدث خطأ أثناء تسليم الاختبار", 500);
  }
}
