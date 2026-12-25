import type {
  AttemptAnswerReviewDTO,
  GradingStatus,
  NativeQuizDTO,
  PublicAttemptResultDTO,
  QuestionAccuracyStat,
  QuestionType,
  QuizOption,
  ResultVisibility,
} from "@/types/quiz";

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

export interface AnswerQuestionMetaInput {
  question?: {
    prompt: string;
    type: string;
    imageUrl: string | null;
    options: unknown;
    correctAnswers: string[];
    explanation: string | null;
    order?: number;
  } | null;
  questionSnapshot?: unknown;
  isManuallyGraded?: boolean;
}

export interface ResolvedAnswerQuestionMeta {
  prompt: string;
  type: QuestionType;
  imageUrl: string | null;
  options: QuizOption[];
  correctAnswers: string[];
  explanation: string | null;
  order: number;
  hasAcceptedAnswers: boolean;
  requiresManualGrading: boolean;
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

/** Returns true when a Question requires manual teacher grading. */
export function isQuestionManualGrading(
  type: QuestionType,
  hasAcceptedAnswers: boolean,
): boolean {
  return type === "ESSAY" || (type === "SHORT_ANSWER" && !hasAcceptedAnswers);
}

/** Resolves Question metadata from live Question with questionSnapshot fallback. */
export function resolveAnswerQuestionMeta(
  ans: AnswerQuestionMetaInput,
): ResolvedAnswerQuestionMeta {
  const snapshot =
    (ans.questionSnapshot as {
      prompt?: string;
      type?: QuestionType;
      imageUrl?: string | null;
      options?: QuizOption[];
      correctAnswers?: string[];
      explanation?: string | null;
    } | null) ?? {};

  const type = ((ans.question?.type as QuestionType) ??
    snapshot.type ??
    "SINGLE_CHOICE") as QuestionType;
  const correctAnswers =
    ans.question?.correctAnswers ?? snapshot.correctAnswers ?? [];
  const hasAcceptedAnswers = correctAnswers.length > 0;

  return {
    prompt: ans.question?.prompt ?? snapshot.prompt ?? "",
    type,
    imageUrl: ans.question?.imageUrl ?? snapshot.imageUrl ?? null,
    options:
      (ans.question?.options as unknown as QuizOption[]) ??
      snapshot.options ??
      [],
    correctAnswers,
    explanation: ans.question?.explanation ?? snapshot.explanation ?? null,
    order: ans.question?.order ?? 9999,
    hasAcceptedAnswers,
    requiresManualGrading:
      isQuestionManualGrading(type, hasAcceptedAnswers) ||
      Boolean(ans.isManuallyGraded),
  };
}

/**
 * Grades a single student response against a Question definition.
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
      return {
        isCorrect: false,
        pointsAwarded: 0,
        maxPoints,
        needsManualReview: false,
      };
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
      return {
        isCorrect: false,
        pointsAwarded: 0,
        maxPoints,
        needsManualReview: false,
      };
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
      return {
        isCorrect: false,
        pointsAwarded: 0,
        maxPoints,
        needsManualReview: false,
      };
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

  return {
    isCorrect: null,
    pointsAwarded: 0,
    maxPoints,
    needsManualReview: true,
  };
}

/** Clamps a teacher's manual score to [0, maxPoints] in 0.5 steps and derives isCorrect. */
export function computeManualGradeUpdate(
  maxPoints: number,
  pointsAwarded: number,
): { pointsAwarded: number; isCorrect: boolean | null } {
  const clampedPoints = roundToHalf(
    Math.min(maxPoints, Math.max(0, pointsAwarded)),
  );
  const isCorrect =
    maxPoints > 0 && clampedPoints >= maxPoints
      ? true
      : clampedPoints === 0
        ? false
        : null;
  return { pointsAwarded: clampedPoints, isCorrect };
}

/** Recomputes Quiz Attempt totals and overall GradingStatus from its AttemptAnswer rows. */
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
    const isManualType = isQuestionManualGrading(
      ans.type,
      ans.hasAcceptedAnswers,
    );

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
  const totalScore = roundToHalf(roundedAuto + roundedManual);
  const roundedMax = roundToHalf(maxScore);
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

/** Evaluates whether a Quiz is available and whether a Quiz Participant may attempt it. */
export function evaluateQuizEligibility(
  quiz: {
    isVisible: boolean;
    status: string;
    mode: string;
    maxAttempts: number;
  } | null,
  attemptsUsed: number,
):
  | {
      ok: true;
      allowed: boolean;
      attemptsUsed: number;
      maxAttempts: number;
    }
  | { ok: false; status: 400 | 404; error: string } {
  if (!quiz || !quiz.isVisible || quiz.status !== "PUBLISHED") {
    return { ok: false, status: 404, error: "الاختبار غير متاح حالياً" };
  }
  if (quiz.mode !== "NATIVE") {
    return {
      ok: false,
      status: 400,
      error: "هذا الاختبار غير مخصص للنظام التفاعلي",
    };
  }
  return {
    ok: true,
    allowed: quiz.maxAttempts === 0 || attemptsUsed < quiz.maxAttempts,
    attemptsUsed,
    maxAttempts: quiz.maxAttempts,
  };
}

/** Projects a Quiz Attempt through the authoritative Result Visibility policy. */
export function projectPublicAttemptResult(input: {
  attempt: {
    id: string;
    attemptNumber: number;
    submittedAt: Date;
    timeSpentSeconds: number | null;
    gradingStatus: string;
    autoScore: number;
    manualScore: number;
    totalScore: number;
    maxScore: number;
    percentage: number;
    teacherFeedback: string | null;
    answers?: Array<
      AnswerQuestionMetaInput & {
        id: string;
        questionId: string | null;
        selectedOptions: string[];
        textAnswer: string | null;
        isCorrect: boolean | null;
        pointsAwarded: number;
        maxPoints: number;
        isManuallyGraded: boolean;
        feedback: string | null;
      }
    >;
  };
  quiz: {
    id: string;
    title: string;
    resultVisibility: string;
  };
}): PublicAttemptResultDTO {
  const { attempt, quiz } = input;
  const visibility = quiz.resultVisibility as ResultVisibility;

  if (visibility === "AFTER_MANUAL_RELEASE") {
    return {
      attemptId: attempt.id,
      quizId: quiz.id,
      quizTitle: quiz.title,
      attemptNumber: attempt.attemptNumber,
      submittedAt: attempt.submittedAt.toISOString(),
      timeSpentSeconds: attempt.timeSpentSeconds,
      resultVisibility: visibility,
      gradingStatus: attempt.gradingStatus as GradingStatus,
    };
  }

  let reviewAnswers: AttemptAnswerReviewDTO[] | undefined;
  if (visibility === "IMMEDIATE_WITH_ANSWERS" && attempt.answers) {
    const ordered = [...attempt.answers]
      .map((ans) => ({ ans, meta: resolveAnswerQuestionMeta(ans) }))
      .sort((a, b) => a.meta.order - b.meta.order);

    reviewAnswers = ordered.map(({ ans, meta }) => ({
      id: ans.id,
      questionId: ans.questionId,
      prompt: meta.prompt,
      type: meta.type,
      imageUrl: meta.imageUrl,
      options: meta.options,
      selectedOptions: ans.selectedOptions,
      textAnswer: ans.textAnswer,
      isCorrect: ans.isCorrect,
      pointsAwarded: ans.pointsAwarded,
      maxPoints: ans.maxPoints,
      isManuallyGraded: ans.isManuallyGraded,
      feedback: ans.feedback,
      correctAnswers: meta.correctAnswers,
      explanation: meta.explanation,
    }));
  }

  return {
    attemptId: attempt.id,
    quizId: quiz.id,
    quizTitle: quiz.title,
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
}

/** Computes a Quiz Participant's average percentage across visible attempts. */
export function computeParticipantAveragePercentage(
  attempts: PublicAttemptResultDTO[],
): number | null {
  const visibleScores = attempts.filter(
    (a) => typeof a.percentage === "number",
  );
  if (visibleScores.length === 0) return null;
  const total = visibleScores.reduce((s, a) => s + (a.percentage ?? 0), 0);
  return Math.round((total / visibleScores.length) * 10) / 10;
}

/** Sanitizes a Quiz payload for admin vs public callers (stripping answer keys for public). */
export function sanitizeQuizForCaller<
  TQuestion extends {
    id: string;
    sectionId: string;
    type: string;
    prompt: string;
    imageUrl: string | null;
    points: number;
    options: unknown;
    isRequired: boolean;
    order: number;
    correctAnswers: string[];
    explanation: string | null;
  },
  TSection extends { questions: TQuestion[] },
  TQuiz extends { sections: TSection[] },
>(quiz: TQuiz, isAdmin: boolean) {
  if (isAdmin) {
    return {
      ...quiz,
      sections: quiz.sections.map((sec) => ({
        ...sec,
        questions: sec.questions.map((q) => ({
          ...q,
          maxSelections:
            q.type === "MULTIPLE_CHOICE"
              ? Math.max(1, q.correctAnswers.length)
              : 1,
        })),
      })),
    };
  }

  return {
    ...quiz,
    sections: quiz.sections.map((sec) => ({
      ...sec,
      questions: sec.questions.map((q) => ({
        id: q.id,
        sectionId: q.sectionId,
        type: q.type,
        prompt: q.prompt,
        imageUrl: q.imageUrl,
        points: q.points,
        options: q.options,
        isRequired: q.isRequired,
        order: q.order,
        maxSelections:
          q.type === "MULTIPLE_CHOICE"
            ? Math.max(1, q.correctAnswers.length)
            : 1,
      })),
    })),
  };
}

/** Computes Quiz summary metrics and per-Question accuracy statistics. */
export function computeQuizAnalytics(
  questions: Array<{
    id: string;
    prompt: string;
    type: string;
    points: number;
  }>,
  attempts: Array<{
    participantId: string;
    totalScore: number;
    percentage: number;
    gradingStatus: string;
    answers: Array<{
      questionId: string | null;
      isCorrect: boolean | null;
      pointsAwarded: number;
      maxPoints: number;
    }>;
  }>,
): {
  summary: {
    totalAttempts: number;
    uniqueParticipants: number;
    pendingReviews: number;
    averageScore: number;
    averagePercentage: number;
    highestScore: number;
    lowestScore: number;
  };
  questionStats: QuestionAccuracyStat[];
} {
  const totalAttempts = attempts.length;
  const uniqueParticipants = new Set(attempts.map((a) => a.participantId)).size;
  const pendingReviews = attempts.filter(
    (a) => a.gradingStatus === "PENDING_REVIEW",
  ).length;

  const scores = attempts.map((a) => a.totalScore);
  const percentages = attempts.map((a) => a.percentage);

  const averageScore =
    totalAttempts > 0
      ? Math.round((scores.reduce((s, v) => s + v, 0) / totalAttempts) * 10) /
        10
      : 0;
  const averagePercentage =
    totalAttempts > 0
      ? Math.round(
          (percentages.reduce((s, v) => s + v, 0) / totalAttempts) * 10,
        ) / 10
      : 0;
  const highestScore = totalAttempts > 0 ? Math.max(...scores) : 0;
  const lowestScore = totalAttempts > 0 ? Math.min(...scores) : 0;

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

  const questionStats: QuestionAccuracyStat[] = questions.map((q) => {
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

  return {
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
  };
}

/**
 * Pure client-safe attempt simulator for Teacher Quiz Preview.
 * Uses the exact same grading & ResultVisibility projection as live submissions
 * without writing anything to PostgreSQL.
 */
export function simulateQuizAttempt(
  quiz: Pick<NativeQuizDTO, "id" | "title" | "resultVisibility" | "sections">,
  answers: Record<string, StudentAnswerInput>,
  startedAtIso: string,
  options?: {
    visibilityOverride?: ResultVisibility;
    now?: Date;
  },
): PublicAttemptResultDTO {
  const submittedAt = options?.now ?? new Date();
  const startedAt = new Date(startedAtIso);
  const timeSpentSeconds = Number.isNaN(startedAt.getTime())
    ? 0
    : Math.max(0, Math.round((submittedAt.getTime() - startedAt.getTime()) / 1000));

  const flatQuestions = (quiz.sections ?? []).flatMap((sec, sIdx) =>
    (sec.questions ?? []).map((q, qIdx) => ({
      question: q,
      id: q.id || `preview-q-${sIdx}-${qIdx}`,
      globalOrder: sIdx * 1000 + qIdx,
    })),
  );

  const gradedRows = flatQuestions.map(({ question, id, globalOrder }) => {
    const input = answers[id] ?? { selectedOptions: [], textAnswer: "" };
    const selectedOptions = input.selectedOptions ?? [];
    const textAnswer = input.textAnswer ?? null;
    const outcome = gradeQuestionAnswer(
      {
        id,
        type: question.type,
        points: question.points,
        correctAnswers: question.correctAnswers ?? [],
      },
      { selectedOptions, textAnswer },
    );

    return {
      id,
      globalOrder,
      question,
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
      type: row.question.type,
      hasAcceptedAnswers: (row.question.correctAnswers ?? []).length > 0,
    })),
  );

  return projectPublicAttemptResult({
    quiz: {
      id: quiz.id || "preview",
      title: quiz.title || "معاينة الاختبار",
      resultVisibility: options?.visibilityOverride ?? quiz.resultVisibility,
    },
    attempt: {
      id: "preview-attempt",
      attemptNumber: 1,
      submittedAt,
      timeSpentSeconds,
      gradingStatus: totals.gradingStatus,
      autoScore: totals.autoScore,
      manualScore: totals.manualScore,
      totalScore: totals.totalScore,
      maxScore: totals.maxScore,
      percentage: totals.percentage,
      teacherFeedback: null,
      answers: gradedRows.map((row) => ({
        id: `preview-ans-${row.id}`,
        questionId: row.id,
        selectedOptions: row.selectedOptions,
        textAnswer: row.textAnswer,
        isCorrect: row.outcome.isCorrect,
        pointsAwarded: row.outcome.pointsAwarded,
        maxPoints: row.outcome.maxPoints,
        isManuallyGraded: false,
        feedback: null,
        question: {
          prompt: row.question.prompt,
          type: row.question.type,
          imageUrl: row.question.imageUrl ?? null,
          options: row.question.options ?? [],
          correctAnswers: row.question.correctAnswers ?? [],
          explanation: row.question.explanation ?? null,
          order: row.globalOrder,
        },
      })),
    },
  });
}
