import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { computeQuizAnalytics } from "@/lib/quizEvaluation";

export const GET = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }) => {
    const { id } = await params;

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
    const { summary, questionStats } = computeQuizAnalytics(
      quiz.questions,
      attempts,
    );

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
      summary,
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
  },
  { errorMessage: "حدث خطأ أثناء جلب تحليلات الاختبار" },
);
