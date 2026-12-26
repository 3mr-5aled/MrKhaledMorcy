import { db } from "@/lib/db";
import {
  gradeQuestionAnswer,
  recalculateAttemptTotals,
  resolveAnswerQuestionMeta,
} from "@/lib/quizEvaluation";
import type { QuestionType } from "@/types/quiz";

export * from "@/lib/quizEvaluation";

const REGRADE_BATCH_SIZE = 5;

/**
 * Re-grades all auto-gradable AttemptAnswer records for a Quiz without
 * overwriting any answers that were already manually graded by a teacher.
 * Skips unchanged rows and processes modified attempts in bounded batches.
 */
export async function regradeQuizAttempts(quizId: string) {
  const quiz = await db.quiz.findUnique({
    where: { id: quizId },
    include: {
      questions: true,
      attempts: {
        include: {
          answers: true,
        },
      },
    },
  });

  if (!quiz) {
    throw new Error("الاختبار غير موجود");
  }

  const questionMap = new Map(quiz.questions.map((q) => [q.id, q]));

  const pendingAttemptPlans: Array<{
    attemptId: string;
    answerUpdates: Array<{
      answerId: string;
      isCorrect: boolean | null;
      pointsAwarded: number;
      maxPoints: number;
    }>;
    totals: ReturnType<typeof recalculateAttemptTotals>;
    totalsChanged: boolean;
  }> = [];

  for (const attempt of quiz.attempts) {
    const answerUpdates: Array<{
      answerId: string;
      isCorrect: boolean | null;
      pointsAwarded: number;
      maxPoints: number;
    }> = [];
    const updatedSummaries: Array<{
      pointsAwarded: number;
      maxPoints: number;
      isManuallyGraded: boolean;
      type: QuestionType;
      hasAcceptedAnswers: boolean;
    }> = [];

    for (const ans of attempt.answers) {
      const q = ans.questionId ? questionMap.get(ans.questionId) : undefined;
      const meta = resolveAnswerQuestionMeta({
        question: q ?? null,
        questionSnapshot: ans.questionSnapshot,
        isManuallyGraded: ans.isManuallyGraded,
      });

      if (!ans.isManuallyGraded && q) {
        const outcome = gradeQuestionAnswer(
          {
            id: q.id,
            type: q.type as QuestionType,
            points: q.points,
            correctAnswers: q.correctAnswers,
          },
          {
            selectedOptions: ans.selectedOptions,
            textAnswer: ans.textAnswer,
          },
        );

        if (
          ans.isCorrect !== outcome.isCorrect ||
          ans.pointsAwarded !== outcome.pointsAwarded ||
          ans.maxPoints !== outcome.maxPoints
        ) {
          answerUpdates.push({
            answerId: ans.id,
            isCorrect: outcome.isCorrect,
            pointsAwarded: outcome.pointsAwarded,
            maxPoints: outcome.maxPoints,
          });
        }

        updatedSummaries.push({
          pointsAwarded: outcome.pointsAwarded,
          maxPoints: outcome.maxPoints,
          isManuallyGraded: false,
          type: q.type as QuestionType,
          hasAcceptedAnswers: q.correctAnswers.length > 0,
        });
      } else {
        updatedSummaries.push({
          pointsAwarded: ans.pointsAwarded,
          maxPoints: ans.maxPoints,
          isManuallyGraded: ans.isManuallyGraded,
          type: meta.type,
          hasAcceptedAnswers: meta.hasAcceptedAnswers,
        });
      }
    }

    const totals = recalculateAttemptTotals(updatedSummaries);
    const totalsChanged =
      attempt.autoScore !== totals.autoScore ||
      attempt.manualScore !== totals.manualScore ||
      attempt.totalScore !== totals.totalScore ||
      attempt.maxScore !== totals.maxScore ||
      attempt.percentage !== totals.percentage ||
      attempt.gradingStatus !== totals.gradingStatus;

    if (answerUpdates.length > 0 || totalsChanged) {
      pendingAttemptPlans.push({
        attemptId: attempt.id,
        answerUpdates,
        totals,
        totalsChanged,
      });
    }
  }

  for (let i = 0; i < pendingAttemptPlans.length; i += REGRADE_BATCH_SIZE) {
    const batch = pendingAttemptPlans.slice(i, i + REGRADE_BATCH_SIZE);
    await Promise.all(
      batch.map((plan) =>
        db.$transaction(
          async (tx) => {
            if (plan.answerUpdates.length > 0) {
              await Promise.all(
                plan.answerUpdates.map((u) =>
                  tx.attemptAnswer.update({
                    where: { id: u.answerId },
                    data: {
                      isCorrect: u.isCorrect,
                      pointsAwarded: u.pointsAwarded,
                      maxPoints: u.maxPoints,
                    },
                  }),
                ),
              );
            }

            if (plan.totalsChanged) {
              await tx.quizAttempt.update({
                where: { id: plan.attemptId },
                data: {
                  autoScore: plan.totals.autoScore,
                  manualScore: plan.totals.manualScore,
                  totalScore: plan.totals.totalScore,
                  maxScore: plan.totals.maxScore,
                  percentage: plan.totals.percentage,
                  gradingStatus: plan.totals.gradingStatus,
                },
              });
            }
          },
          { timeout: 15000 },
        ),
      ),
    );
  }

  return { attemptsUpdated: pendingAttemptPlans.length };
}
