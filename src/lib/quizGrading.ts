import { db } from "@/lib/db";
import {
  gradeQuestionAnswer,
  recalculateAttemptTotals,
  resolveAnswerQuestionMeta,
} from "@/lib/quizEvaluation";
import type { QuestionType } from "@/types/quiz";

export * from "@/lib/quizEvaluation";

/**
 * Re-grades all auto-gradable AttemptAnswer records for a Quiz without
 * overwriting any answers that were already manually graded by a teacher.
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

  for (const attempt of quiz.attempts) {
    const updates: Array<{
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

        updates.push({
          answerId: ans.id,
          isCorrect: outcome.isCorrect,
          pointsAwarded: outcome.pointsAwarded,
          maxPoints: outcome.maxPoints,
        });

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

    await db.$transaction(
      async (tx) => {
        if (updates.length > 0) {
          await Promise.all(
            updates.map((u) =>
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

        await tx.quizAttempt.update({
          where: { id: attempt.id },
          data: {
            autoScore: totals.autoScore,
            manualScore: totals.manualScore,
            totalScore: totals.totalScore,
            maxScore: totals.maxScore,
            percentage: totals.percentage,
            gradingStatus: totals.gradingStatus,
          },
        });
      },
      { timeout: 15000 },
    );
  }

  return { attemptsUpdated: quiz.attempts.length };
}
