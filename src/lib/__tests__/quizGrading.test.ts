import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  gradeQuestionAnswer,
  normalizeShortAnswer,
  recalculateAttemptTotals,
  roundToHalf,
} from "../quizGrading";

describe("roundToHalf & normalizeShortAnswer", () => {
  it("rounds numbers to nearest 0.5", () => {
    assert.equal(roundToHalf(1.24), 1);
    assert.equal(roundToHalf(1.25), 1.5);
    assert.equal(roundToHalf(1.74), 1.5);
    assert.equal(roundToHalf(1.76), 2);
  });

  it("normalizes case, repeated whitespace, and trailing punctuation", () => {
    assert.equal(
      normalizeShortAnswer("  Was   Walking.!؟  "),
      "was walking",
    );
    assert.equal(normalizeShortAnswer("didn't،"), "didn't");
  });
});

describe("gradeQuestionAnswer", () => {
  it("grades SINGLE_CHOICE as all-or-nothing", () => {
    const q = {
      id: "q1",
      type: "SINGLE_CHOICE" as const,
      points: 2,
      correctAnswers: ["b"],
    };

    assert.deepEqual(gradeQuestionAnswer(q, { selectedOptions: ["b"] }), {
      isCorrect: true,
      pointsAwarded: 2,
      maxPoints: 2,
      needsManualReview: false,
    });

    assert.deepEqual(gradeQuestionAnswer(q, { selectedOptions: ["a"] }), {
      isCorrect: false,
      pointsAwarded: 0,
      maxPoints: 2,
      needsManualReview: false,
    });

    assert.deepEqual(gradeQuestionAnswer(q, { selectedOptions: ["a", "b"] }), {
      isCorrect: false,
      pointsAwarded: 0,
      maxPoints: 2,
      needsManualReview: false,
    });

    assert.deepEqual(
      gradeQuestionAnswer(
        { ...q, correctAnswers: [] },
        { selectedOptions: ["b"] },
      ),
      {
        isCorrect: false,
        pointsAwarded: 0,
        maxPoints: 2,
        needsManualReview: false,
      },
    );
  });

  it("grades MULTIPLE_CHOICE with partial credit, excess penalty, and deduplication", () => {
    const q = {
      id: "q2",
      type: "MULTIPLE_CHOICE" as const,
      points: 2,
      correctAnswers: ["a", "c"],
    };

    assert.deepEqual(gradeQuestionAnswer(q, { selectedOptions: ["a", "c"] }), {
      isCorrect: true,
      pointsAwarded: 2,
      maxPoints: 2,
      needsManualReview: false,
    });

    // Duplicate IDs should be deduplicated
    assert.deepEqual(
      gradeQuestionAnswer(q, { selectedOptions: ["a", "a", "c"] }),
      {
        isCorrect: true,
        pointsAwarded: 2,
        maxPoints: 2,
        needsManualReview: false,
      },
    );

    // 1 of 2 correct
    assert.deepEqual(gradeQuestionAnswer(q, { selectedOptions: ["a"] }), {
      isCorrect: false,
      pointsAwarded: 1,
      maxPoints: 2,
      needsManualReview: false,
    });

    // 1 correct + 1 wrong (still 2 total picks -> no excess, 1/2 points)
    assert.deepEqual(gradeQuestionAnswer(q, { selectedOptions: ["a", "b"] }), {
      isCorrect: false,
      pointsAwarded: 1,
      maxPoints: 2,
      needsManualReview: false,
    });

    // 1 correct + 2 wrong (3 picks vs max 2 -> excess 1, ratio = (1-1)/2 = 0)
    assert.deepEqual(
      gradeQuestionAnswer(q, { selectedOptions: ["a", "b", "d"] }),
      {
        isCorrect: false,
        pointsAwarded: 0,
        maxPoints: 2,
        needsManualReview: false,
      },
    );

    assert.deepEqual(
      gradeQuestionAnswer(
        { ...q, correctAnswers: [] },
        { selectedOptions: ["a"] },
      ),
      {
        isCorrect: false,
        pointsAwarded: 0,
        maxPoints: 2,
        needsManualReview: false,
      },
    );
  });

  it("grades SHORT_ANSWER via normalized match or flags for manual review when key is empty", () => {
    const autoShort = {
      id: "q3",
      type: "SHORT_ANSWER" as const,
      points: 1.5,
      correctAnswers: ["didn't", "did not"],
    };

    assert.deepEqual(
      gradeQuestionAnswer(autoShort, { textAnswer: "  Did   Not. " }),
      {
        isCorrect: true,
        pointsAwarded: 1.5,
        maxPoints: 1.5,
        needsManualReview: false,
      },
    );

    assert.deepEqual(gradeQuestionAnswer(autoShort, { textAnswer: "   " }), {
      isCorrect: false,
      pointsAwarded: 0,
      maxPoints: 1.5,
      needsManualReview: false,
    });

    assert.deepEqual(gradeQuestionAnswer(autoShort, { textAnswer: "does not" }), {
      isCorrect: false,
      pointsAwarded: 0,
      maxPoints: 1.5,
      needsManualReview: false,
    });

    const manualShort = {
      id: "q4",
      type: "SHORT_ANSWER" as const,
      points: 2,
      correctAnswers: [],
    };

    assert.deepEqual(
      gradeQuestionAnswer(manualShort, { textAnswer: "some answer" }),
      {
        isCorrect: null,
        pointsAwarded: 0,
        maxPoints: 2,
        needsManualReview: true,
      },
    );
  });

  it("queues ESSAY questions for manual review", () => {
    const essay = {
      id: "q5",
      type: "ESSAY" as const,
      points: 5,
      correctAnswers: [],
    };

    assert.deepEqual(gradeQuestionAnswer(essay, { textAnswer: "My essay" }), {
      isCorrect: null,
      pointsAwarded: 0,
      maxPoints: 5,
      needsManualReview: true,
    });
  });
});

describe("recalculateAttemptTotals", () => {
  it("computes AUTO_GRADED status when all questions are auto-graded", () => {
    const totals = recalculateAttemptTotals([
      {
        pointsAwarded: 2,
        maxPoints: 2,
        isManuallyGraded: false,
        type: "SINGLE_CHOICE",
        hasAcceptedAnswers: true,
      },
      {
        pointsAwarded: 1,
        maxPoints: 2,
        isManuallyGraded: false,
        type: "MULTIPLE_CHOICE",
        hasAcceptedAnswers: true,
      },
    ]);

    assert.deepEqual(totals, {
      autoScore: 3,
      manualScore: 0,
      totalScore: 3,
      maxScore: 4,
      percentage: 75,
      gradingStatus: "AUTO_GRADED",
    });
  });

  it("computes PENDING_REVIEW when an essay or keyless short answer awaits grading", () => {
    const totals = recalculateAttemptTotals([
      {
        pointsAwarded: 2,
        maxPoints: 2,
        isManuallyGraded: false,
        type: "SINGLE_CHOICE",
        hasAcceptedAnswers: true,
      },
      {
        pointsAwarded: 0,
        maxPoints: 5,
        isManuallyGraded: false,
        type: "ESSAY",
        hasAcceptedAnswers: false,
      },
    ]);

    assert.equal(totals.gradingStatus, "PENDING_REVIEW");
    assert.equal(totals.autoScore, 2);
    assert.equal(totals.manualScore, 0);
    assert.equal(totals.totalScore, 2);
    assert.equal(totals.maxScore, 7);
  });

  it("computes GRADED and keeps totalScore consistent with rounded auto/manual scores", () => {
    const totals = recalculateAttemptTotals([
      {
        pointsAwarded: 1.25,
        maxPoints: 2,
        isManuallyGraded: false,
        type: "SINGLE_CHOICE",
        hasAcceptedAnswers: true,
      },
      {
        pointsAwarded: 3.25,
        maxPoints: 4,
        isManuallyGraded: true,
        type: "ESSAY",
        hasAcceptedAnswers: false,
      },
    ]);

    assert.equal(totals.autoScore, 1.5);
    assert.equal(totals.manualScore, 3.5);
    assert.equal(totals.totalScore, 5);
    assert.equal(totals.maxScore, 6);
    assert.equal(totals.percentage, 83.3);
    assert.equal(totals.gradingStatus, "GRADED");
  });

  it("handles zero maxScore safely without NaN", () => {
    const totals = recalculateAttemptTotals([]);
    assert.deepEqual(totals, {
      autoScore: 0,
      manualScore: 0,
      totalScore: 0,
      maxScore: 0,
      percentage: 0,
      gradingStatus: "AUTO_GRADED",
    });
  });
});
