import {
  apiError,
  apiSuccess,
  getAuthSession,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { db } from "@/lib/db";
import type { QuestionAccuracyStat, QuestionType } from "@/types/quiz";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return unauthorizedResponse();
    }

    const quiz = await db.quiz.findUnique({
      where: { id },
      include: {
        grade: true,
        unit: { include: { grade: true } },
        lesson: { include: { unit: { include: { grade: true } } } },
        questions: {
          orderBy: [{ section: { order: "asc" } }, { order: "asc" }],
        },
        attempts: {
          orderBy: { submittedAt: "desc" },
          include: {
            participant: true,
            answers: true,
          },
        },
      },
    });

    if (!quiz) {
      return apiError("الاختبار غير موجود", 404);
    }

    const attempts = quiz.attempts;
    const totalAttempts = attempts.length;
    const uniqueParticipants = new Set(attempts.map((a) => a.participantId)).size;
    const pendingReviews = attempts.filter(
      (a) => a.gradingStatus === "PENDING_REVIEW",
    ).length;

    const scores = attempts.map((a) => a.totalScore);
    const percentages = attempts.map((a) => a.percentage);

    const averageScore =
      totalAttempts > 0
        ? Math.round((scores.reduce((s, v) => s + v, 0) / totalAttempts) * 10) / 10
        : 0;
    const averagePercentage =
      totalAttempts > 0
        ? Math.round(
            (percentages.reduce((s, v) => s + v, 0) / totalAttempts) * 10,
          ) / 10
        : 0;
    const highestScore = totalAttempts > 0 ? Math.max(...scores) : 0;
    const lowestScore = totalAttempts > 0 ? Math.min(...scores) : 0;

    // Question accuracy breakdown
    const answersByQuestion = new Map<
      string,
      Array<{ isCorrect: boolean | null; pointsAwarded: number; maxPoints: number }>
    >();

    for (const attempt of attempts) {
      for (const ans of attempt.answers) {
        if (!ans.questionId) continue;
        const list = answersByQuestion.get(ans.questionId) ?? [];
        list.push({
          isCorrect: ans.isCorrect,
          pointsAwarded: ans.pointsAwarded,
          maxPoints: ans.maxPoints,
        });
        answersByQuestion.set(ans.questionId, list);
      }
    }

    const questionStats: QuestionAccuracyStat[] = quiz.questions.map((q) => {
      const responses = answersByQuestion.get(q.id) ?? [];
      const totalResponses = responses.length;
      const correctCount = responses.filter(
        (r) =>
          r.isCorrect === true ||
          (r.maxPoints > 0 && r.pointsAwarded >= r.maxPoints),
      ).length;
      const accuracyRate =
        totalResponses > 0
          ? Math.round((correctCount / totalResponses) * 100)
          : 0;

      return {
        questionId: q.id,
        prompt: q.prompt,
        type: q.type as QuestionType,
        points: q.points,
        totalResponses,
        correctCount,
        accuracyRate,
      };
    });

    return apiSuccess({
      quiz: {
        id: quiz.id,
        title: quiz.title,
        mode: quiz.mode,
        status: quiz.status,
        publishAt: quiz.publishAt,
        isVisible: quiz.isVisible,
        resultVisibility: quiz.resultVisibility,
        totalPoints: quiz.totalPoints,
        duration: quiz.duration,
        maxAttempts: quiz.maxAttempts,
      },
      summary: {
        totalAttempts,
        uniqueParticipants,
        pendingReviews,
        averageScore,
        averagePercentage,
        highestScore,
        lowestScore,
      },
      questionStats,
      attempts: attempts.map((a) => ({
        id: a.id,
        attemptNumber: a.attemptNumber,
        startedAt: a.startedAt,
        submittedAt: a.submittedAt,
        timeSpentSeconds: a.timeSpentSeconds,
        autoScore: a.autoScore,
        manualScore: a.manualScore,
        totalScore: a.totalScore,
        maxScore: a.maxScore,
        percentage: a.percentage,
        gradingStatus: a.gradingStatus,
        teacherFeedback: a.teacherFeedback,
        participant: {
          id: a.participant.id,
          name: a.participant.name,
          phone: a.participant.phone,
          parentPhone: a.participant.parentPhone,
        },
      })),
    });
  } catch (error) {
    console.error("Error fetching quiz analytics:", error);
    return apiError("حدث خطأ أثناء جلب تحليلات الاختبار", 500);
  }
}
