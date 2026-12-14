import { db } from "@/lib/db";
import type { GradingStatus, QuestionType } from "@/types/quiz";

export interface GradableQuestion {
  id: string;
  type: QuestionType;
  points: number;
  correctAnswers: string[];
}

export interface StudentAnswerInput {
  selectedOptions?: string[];
  textAnswer?: string | null;
}

export interface GradeOutcome {
  isCorrect: boolean | null;
  pointsAwarded: number;
  maxPoints: number;
  needsManualReview: boolean;
}

/** Rounds a score to the nearest 0.5 mark (e.g., 1.5, 2.0). */
export function roundToHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

/** Normalizes short-answer text for forgiving comparison (case, whitespace, trailing punctuation). */
export function normalizeShortAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?؟،]+$/g, "")
    .trim();
}

/**
 * Grades a single student response against a question definition.
 * - SINGLE_CHOICE: all-or-nothing
 * - MULTIPLE_CHOICE: partial credit proportional to correct selections, penalizing excess picks
 * - SHORT_ANSWER: normalized match against accepted answers, or queued for manual review if empty
 * - ESSAY: always queued for manual review
 */
export function gradeQuestionAnswer(
  question: GradableQuestion,
  input: StudentAnswerInput,
): GradeOutcome {
  const maxPoints = Math.max(0, question.points || 0);
  const selected = Array.from(new Set(input.selectedOptions ?? []));
  const textAnswer = input.textAnswer ?? "";

  if (question.type === "SINGLE_CHOICE") {
    const expected = question.correctAnswers[0];
    if (!expected) {
      return { isCorrect: false, pointsAwarded: 0, maxPoints, needsManualReview: false };
    }
    const isCorrect = selected.length === 1 && selected[0] === expected;
    return {
      isCorrect,
      pointsAwarded: isCorrect ? maxPoints : 0,
      maxPoints,
      needsManualReview: false,
    };
  }

  if (question.type === "MULTIPLE_CHOICE") {
    const correctSet = new Set(question.correctAnswers);
    const maxSelections = correctSet.size;
    if (maxSelections === 0) {
      return { isCorrect: false, pointsAwarded: 0, maxPoints, needsManualReview: false };
    }

    const correctPicked = selected.filter((id) => correctSet.has(id)).length;
    const excess = Math.max(0, selected.length - maxSelections);
    const ratio = Math.max(0, (correctPicked - excess) / maxSelections);
    const pointsAwarded = roundToHalf(ratio * maxPoints);
    const isCorrect =
      correctPicked === maxSelections && selected.length === maxSelections;

    return {
      isCorrect,
      pointsAwarded,
      maxPoints,
      needsManualReview: false,
    };
  }

  if (question.type === "SHORT_ANSWER") {
    if (question.correctAnswers.length === 0) {
      return {
        isCorrect: null,
        pointsAwarded: 0,
        maxPoints,
        needsManualReview: true,
      };
    }

    const normalizedInput = normalizeShortAnswer(textAnswer);
    if (!normalizedInput) {
      return { isCorrect: false, pointsAwarded: 0, maxPoints, needsManualReview: false };
    }

    const isMatch = question.correctAnswers.some(
      (ans) => normalizeShortAnswer(ans) === normalizedInput,
    );

    return {
      isCorrect: isMatch,
      pointsAwarded: isMatch ? maxPoints : 0,
      maxPoints,
      needsManualReview: false,
    };
  }

  // ESSAY
  return {
    isCorrect: null,
    pointsAwarded: 0,
    maxPoints,
    needsManualReview: true,
  };
}

/** Recomputes attempt totals and overall GradingStatus from its AttemptAnswer rows. */
export function recalculateAttemptTotals(
  answers: Array<{
    pointsAwarded: number;
    maxPoints: number;
    isManuallyGraded: boolean;
    type: QuestionType;
    hasAcceptedAnswers: boolean;
  }>,
): {
  autoScore: number;
  manualScore: number;
  totalScore: number;
  maxScore: number;
  percentage: number;
  gradingStatus: GradingStatus;
} {
  let autoScore = 0;
  let manualScore = 0;
  let maxScore = 0;
  let hasManualQuestion = false;
  let hasPendingManual = false;

  for (const ans of answers) {
    maxScore += ans.maxPoints;
    const isManualType =
      ans.type === "ESSAY" ||
      (ans.type === "SHORT_ANSWER" && !ans.hasAcceptedAnswers);

    if (isManualType || ans.isManuallyGraded) {
      hasManualQuestion = true;
      if (ans.isManuallyGraded) {
        manualScore += ans.pointsAwarded;
      } else {
        hasPendingManual = true;
      }
    } else {
      autoScore += ans.pointsAwarded;
    }
  }

  const roundedAuto = roundToHalf(autoScore);
  const roundedManual = roundToHalf(manualScore);
  const roundedMax = roundToHalf(maxScore);
  const totalScore = roundToHalf(roundedAuto + roundedManual);
  const percentage =
    roundedMax > 0 ? Math.round((totalScore / roundedMax) * 1000) / 10 : 0;

  let gradingStatus: GradingStatus = "AUTO_GRADED";
  if (hasPendingManual) {
    gradingStatus = "PENDING_REVIEW";
  } else if (hasManualQuestion) {
    gradingStatus = "GRADED";
  }

  return {
    autoScore: roundedAuto,
    manualScore: roundedManual,
    totalScore,
    maxScore: roundedMax,
    percentage,
    gradingStatus,
  };
}

/**
 * Re-grades all auto-gradable AttemptAnswer records for a quiz without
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
      const snapshot = (ans.questionSnapshot as {
        type?: QuestionType;
        correctAnswers?: string[];
      } | null) ?? {};

      const qType: QuestionType = q?.type ?? snapshot.type ?? "SINGLE_CHOICE";
      const acceptedCount = q
        ? q.correctAnswers.length
        : (snapshot.correctAnswers?.length ?? 0);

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
          type: qType,
          hasAcceptedAnswers: acceptedCount > 0,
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
