import { describe, expect, it } from "vitest";
import {
  computeManualGradeUpdate,
  computeParticipantAveragePercentage,
  computeQuizAnalytics,
  evaluateQuizEligibility,
  gradeQuestionAnswer,
  projectPublicAttemptResult,
  recalculateAttemptTotals,
  sanitizeQuizForCaller,
  simulateQuizAttempt,
} from "./quizEvaluation";

describe("Quiz Evaluation Module", () => {
  describe("gradeQuestionAnswer", () => {
    it("grades SINGLE_CHOICE as all-or-nothing", () => {
      const q = {
        id: "q1",
        type: "SINGLE_CHOICE" as const,
        points: 2,
        correctAnswers: ["a"],
      };
      expect(gradeQuestionAnswer(q, { selectedOptions: ["a"] })).toEqual({
        isCorrect: true,
        pointsAwarded: 2,
        maxPoints: 2,
        needsManualReview: false,
      });
      expect(gradeQuestionAnswer(q, { selectedOptions: ["b"] })).toEqual({
        isCorrect: false,
        pointsAwarded: 0,
        maxPoints: 2,
        needsManualReview: false,
      });
      expect(gradeQuestionAnswer(q, { selectedOptions: ["a", "b"] })).toEqual({
        isCorrect: false,
        pointsAwarded: 0,
        maxPoints: 2,
        needsManualReview: false,
      });
    });

    it("grades MULTIPLE_CHOICE with partial credit rounded to 0.5 and excess-pick penalty", () => {
      const q = {
        id: "q2",
        type: "MULTIPLE_CHOICE" as const,
        points: 2,
        correctAnswers: ["a", "c"],
      };
      expect(gradeQuestionAnswer(q, { selectedOptions: ["a", "c"] })).toEqual({
        isCorrect: true,
        pointsAwarded: 2,
        maxPoints: 2,
        needsManualReview: false,
      });
      expect(gradeQuestionAnswer(q, { selectedOptions: ["a"] })).toEqual({
        isCorrect: false,
        pointsAwarded: 1,
        maxPoints: 2,
        needsManualReview: false,
      });
      // 1 correct + 2 wrong => 3 picks, excess = 1 => (1 - 1) / 2 = 0
      expect(
        gradeQuestionAnswer(q, { selectedOptions: ["a", "b", "d"] }),
      ).toEqual({
        isCorrect: false,
        pointsAwarded: 0,
        maxPoints: 2,
        needsManualReview: false,
      });
    });

    it("normalizes SHORT_ANSWER and queues empty accepted answers for manual review", () => {
      const autoShort = {
        id: "q3",
        type: "SHORT_ANSWER" as const,
        points: 2,
        correctAnswers: ["went", "had gone"],
      };
      expect(
        gradeQuestionAnswer(autoShort, { textAnswer: "  WENT! " }),
      ).toEqual({
        isCorrect: true,
        pointsAwarded: 2,
        maxPoints: 2,
        needsManualReview: false,
      });
      expect(gradeQuestionAnswer(autoShort, { textAnswer: "go" })).toEqual({
        isCorrect: false,
        pointsAwarded: 0,
        maxPoints: 2,
        needsManualReview: false,
      });

      const manualShort = {
        id: "q4",
        type: "SHORT_ANSWER" as const,
        points: 3,
        correctAnswers: [],
      };
      expect(
        gradeQuestionAnswer(manualShort, { textAnswer: "any answer" }),
      ).toEqual({
        isCorrect: null,
        pointsAwarded: 0,
        maxPoints: 3,
        needsManualReview: true,
      });
    });

    it("always queues ESSAY for manual review", () => {
      const essay = {
        id: "q5",
        type: "ESSAY" as const,
        points: 5,
        correctAnswers: [],
      };
      expect(gradeQuestionAnswer(essay, { textAnswer: "Paragraph" })).toEqual({
        isCorrect: null,
        pointsAwarded: 0,
        maxPoints: 5,
        needsManualReview: true,
      });
    });
  });

  describe("recalculateAttemptTotals & computeManualGradeUpdate", () => {
    it("transitions GradingStatus across AUTO_GRADED, PENDING_REVIEW, and GRADED", () => {
      expect(
        recalculateAttemptTotals([
          {
            pointsAwarded: 2,
            maxPoints: 2,
            isManuallyGraded: false,
            type: "SINGLE_CHOICE",
            hasAcceptedAnswers: true,
          },
        ]).gradingStatus,
      ).toBe("AUTO_GRADED");

      expect(
        recalculateAttemptTotals([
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
        ]).gradingStatus,
      ).toBe("PENDING_REVIEW");

      const graded = recalculateAttemptTotals([
        {
          pointsAwarded: 2,
          maxPoints: 2,
          isManuallyGraded: false,
          type: "SINGLE_CHOICE",
          hasAcceptedAnswers: true,
        },
        {
          pointsAwarded: 4,
          maxPoints: 5,
          isManuallyGraded: true,
          type: "ESSAY",
          hasAcceptedAnswers: false,
        },
      ]);
      expect(graded).toEqual({
        autoScore: 2,
        manualScore: 4,
        totalScore: 6,
        maxScore: 7,
        percentage: 85.7,
        gradingStatus: "GRADED",
      });
    });

    it("clamps manual scores to [0, maxPoints] in 0.5 increments and derives isCorrect", () => {
      expect(computeManualGradeUpdate(5, -2)).toEqual({
        pointsAwarded: 0,
        isCorrect: false,
      });
      expect(computeManualGradeUpdate(5, 10)).toEqual({
        pointsAwarded: 5,
        isCorrect: true,
      });
      expect(computeManualGradeUpdate(5, 3.3)).toEqual({
        pointsAwarded: 3.5,
        isCorrect: null,
      });
    });
  });

  describe("evaluateQuizEligibility", () => {
    it("rejects hidden, draft, and GOOGLE_FORM quizzes", () => {
      expect(evaluateQuizEligibility(null, 0)).toEqual({
        ok: false,
        status: 404,
        error: "الاختبار غير متاح حالياً",
      });
      expect(
        evaluateQuizEligibility(
          { isVisible: false, status: "PUBLISHED", mode: "NATIVE", maxAttempts: 1 },
          0,
        ).ok,
      ).toBe(false);
      expect(
        evaluateQuizEligibility(
          { isVisible: true, status: "PUBLISHED", mode: "GOOGLE_FORM", maxAttempts: 1 },
          0,
        ),
      ).toEqual({
        ok: false,
        status: 400,
        error: "هذا الاختبار غير مخصص للنظام التفاعلي",
      });
    });

    it("enforces maxAttempts while allowing 0 for unlimited", () => {
      expect(
        evaluateQuizEligibility(
          { isVisible: true, status: "PUBLISHED", mode: "NATIVE", maxAttempts: 0 },
          99,
        ),
      ).toEqual({ ok: true, allowed: true, attemptsUsed: 99, maxAttempts: 0 });

      expect(
        evaluateQuizEligibility(
          { isVisible: true, status: "PUBLISHED", mode: "NATIVE", maxAttempts: 1 },
          1,
        ),
      ).toEqual({ ok: true, allowed: false, attemptsUsed: 1, maxAttempts: 1 });
    });
  });

  describe("projectPublicAttemptResult (Result Visibility)", () => {
    const baseAttempt = {
      id: "att-1",
      attemptNumber: 1,
      submittedAt: new Date("2026-12-15T10:00:00.000Z"),
      timeSpentSeconds: 120,
      gradingStatus: "GRADED",
      autoScore: 4,
      manualScore: 4,
      totalScore: 8,
      maxScore: 10,
      percentage: 80,
      teacherFeedback: "أحسنت",
      answers: [
        {
          id: "ans-2",
          questionId: null,
          question: null,
          questionSnapshot: {
            prompt: "Deleted Q",
            type: "SINGLE_CHOICE",
            options: [{ id: "a", text: "A" }],
            correctAnswers: ["a"],
            explanation: "Because A",
          },
          selectedOptions: ["a"],
          textAnswer: null,
          isCorrect: true,
          pointsAwarded: 2,
          maxPoints: 2,
          isManuallyGraded: false,
          feedback: null,
        },
        {
          id: "ans-1",
          questionId: "q1",
          question: {
            prompt: "Live Q",
            type: "SINGLE_CHOICE",
            imageUrl: null,
            options: [{ id: "a", text: "A" }],
            correctAnswers: ["a"],
            explanation: "Live exp",
            order: 0,
          },
          questionSnapshot: null,
          selectedOptions: ["a"],
          textAnswer: null,
          isCorrect: true,
          pointsAwarded: 2,
          maxPoints: 2,
          isManuallyGraded: false,
          feedback: null,
        },
      ],
    };

    it("hides scores, feedback, and answers for AFTER_MANUAL_RELEASE even when GRADED", () => {
      const dto = projectPublicAttemptResult({
        quiz: { id: "qz-1", title: "Exam", resultVisibility: "AFTER_MANUAL_RELEASE" },
        attempt: baseAttempt,
      });
      expect(dto.totalScore).toBeUndefined();
      expect(dto.percentage).toBeUndefined();
      expect(dto.teacherFeedback).toBeUndefined();
      expect(dto.answers).toBeUndefined();
      expect(dto.gradingStatus).toBe("GRADED");
    });

    it("shows scores but omits answers for IMMEDIATE_SCORE_ONLY", () => {
      const dto = projectPublicAttemptResult({
        quiz: { id: "qz-1", title: "Exam", resultVisibility: "IMMEDIATE_SCORE_ONLY" },
        attempt: baseAttempt,
      });
      expect(dto.totalScore).toBe(8);
      expect(dto.percentage).toBe(80);
      expect(dto.answers).toBeUndefined();
    });

    it("shows ordered answers and falls back to questionSnapshot for IMMEDIATE_WITH_ANSWERS", () => {
      const dto = projectPublicAttemptResult({
        quiz: { id: "qz-1", title: "Quiz", resultVisibility: "IMMEDIATE_WITH_ANSWERS" },
        attempt: baseAttempt,
      });
      expect(dto.answers).toHaveLength(2);
      expect(dto.answers?.[0].prompt).toBe("Live Q");
      expect(dto.answers?.[1].prompt).toBe("Deleted Q");
      expect(dto.answers?.[1].explanation).toBe("Because A");
    });

    it("computes average percentage only across visible attempts", () => {
      const hidden = projectPublicAttemptResult({
        quiz: { id: "q1", title: "Hidden", resultVisibility: "AFTER_MANUAL_RELEASE" },
        attempt: baseAttempt,
      });
      const visible = projectPublicAttemptResult({
        quiz: { id: "q2", title: "Visible", resultVisibility: "IMMEDIATE_SCORE_ONLY" },
        attempt: baseAttempt,
      });
      expect(computeParticipantAveragePercentage([hidden])).toBeNull();
      expect(computeParticipantAveragePercentage([hidden, visible])).toBe(80);
    });
  });

  describe("sanitizeQuizForCaller & computeQuizAnalytics", () => {
    it("strips correctAnswers and explanation for public callers", () => {
      const sanitized = sanitizeQuizForCaller(
        {
          id: "qz-1",
          sections: [
            {
              id: "sec-1",
              questions: [
                {
                  id: "q1",
                  sectionId: "sec-1",
                  type: "MULTIPLE_CHOICE",
                  prompt: "Pick two",
                  imageUrl: null,
                  points: 2,
                  options: [
                    { id: "a", text: "A" },
                    { id: "b", text: "B" },
                  ],
                  isRequired: true,
                  order: 0,
                  correctAnswers: ["a", "b"],
                  explanation: "Secret",
                },
              ],
            },
          ],
        },
        false,
      );

      const q = sanitized.sections[0].questions[0] as Record<string, unknown>;
      expect(q.maxSelections).toBe(2);
      expect(q.correctAnswers).toBeUndefined();
      expect(q.explanation).toBeUndefined();
    });

    it("computes summary metrics and per-Question accuracy", () => {
      const analytics = computeQuizAnalytics(
        [{ id: "q1", prompt: "Q1", type: "SINGLE_CHOICE", points: 2 }],
        [
          {
            participantId: "p1",
            totalScore: 2,
            percentage: 100,
            gradingStatus: "AUTO_GRADED",
            answers: [
              { questionId: "q1", isCorrect: true, pointsAwarded: 2, maxPoints: 2 },
            ],
          },
          {
            participantId: "p2",
            totalScore: 0,
            percentage: 0,
            gradingStatus: "AUTO_GRADED",
            answers: [
              { questionId: "q1", isCorrect: false, pointsAwarded: 0, maxPoints: 2 },
            ],
          },
        ],
      );

      expect(analytics.summary).toEqual({
        totalAttempts: 2,
        uniqueParticipants: 2,
        pendingReviews: 0,
        averageScore: 1,
        averagePercentage: 50,
        highestScore: 2,
        lowestScore: 0,
      });
      expect(analytics.questionStats[0]).toMatchObject({
        totalResponses: 2,
        correctCount: 1,
        accuracyRate: 50,
      });
    });
  });

  describe("simulateQuizAttempt (Teacher Quiz Preview)", () => {
    const previewQuiz = {
      id: "draft-1",
      title: "Unit 1 Preview",
      resultVisibility: "IMMEDIATE_WITH_ANSWERS" as const,
      sections: [
        {
          order: 0,
          questions: [
            {
              id: "q1",
              type: "SINGLE_CHOICE" as const,
              prompt: "Choose the <strong>correct</strong> verb.",
              points: 2,
              options: [
                { id: "a", text: "go" },
                { id: "b", text: "went" },
              ],
              correctAnswers: ["b"],
              explanation: "Past simple is <u>went</u>.",
              isRequired: true,
              order: 0,
            },
            {
              id: "q2",
              type: "MULTIPLE_CHOICE" as const,
              prompt: "Choose TWO synonyms of <u>ancient</u>.",
              points: 2,
              options: [
                { id: "a", text: "very old" },
                { id: "b", text: "modern" },
                { id: "c", text: "antique" },
              ],
              correctAnswers: ["a", "c"],
              isRequired: true,
              order: 1,
            },
            {
              id: "q3",
              type: "SHORT_ANSWER" as const,
              prompt: "Complete with the past of go.",
              points: 1,
              options: [],
              correctAnswers: ["went"],
              isRequired: true,
              order: 2,
            },
            {
              id: "q4",
              type: "ESSAY" as const,
              prompt: "Write a paragraph.",
              points: 5,
              options: [],
              correctAnswers: [],
              isRequired: true,
              order: 3,
            },
          ],
        },
      ],
    };

    it("grades all 4 question types locally (including MULTIPLE_CHOICE partial credit & ESSAY pending review) across all 3 ResultVisibility policies", () => {
      const startedAt = "2026-12-26T00:00:00.000Z";
      const now = new Date("2026-12-26T00:02:30.000Z");
      const sampleAnswers = {
        q1: { selectedOptions: ["b"] }, // 2 / 2
        q2: { selectedOptions: ["a"] }, // 1 / 2 partial credit
        q3: { textAnswer: "  WENT! " }, // 1 / 1 normalized match
        q4: { textAnswer: "My essay" }, // 0 / 5 pending manual review
      };

      const withAnswers = simulateQuizAttempt(
        previewQuiz,
        sampleAnswers,
        startedAt,
        { now },
      );

      expect(withAnswers.attemptId).toBe("preview-attempt");
      expect(withAnswers.timeSpentSeconds).toBe(150);
      expect(withAnswers.autoScore).toBe(4);
      expect(withAnswers.maxScore).toBe(10);
      expect(withAnswers.percentage).toBe(40);
      expect(withAnswers.gradingStatus).toBe("PENDING_REVIEW");
      expect(withAnswers.answers).toHaveLength(4);
      expect(withAnswers.answers?.[0].prompt).toBe(
        "Choose the <strong>correct</strong> verb.",
      );
      expect(withAnswers.answers?.[1].pointsAwarded).toBe(1);
      expect(withAnswers.answers?.[2].isCorrect).toBe(true);
      expect(withAnswers.answers?.[3].isCorrect).toBeNull();

      const scoreOnly = simulateQuizAttempt(
        previewQuiz,
        sampleAnswers,
        startedAt,
        { visibilityOverride: "IMMEDIATE_SCORE_ONLY", now },
      );
      expect(scoreOnly.totalScore).toBe(4);
      expect(scoreOnly.maxScore).toBe(10);
      expect(scoreOnly.answers).toBeUndefined();

      const hidden = simulateQuizAttempt(
        previewQuiz,
        sampleAnswers,
        startedAt,
        { visibilityOverride: "AFTER_MANUAL_RELEASE", now },
      );
      expect(hidden.totalScore).toBeUndefined();
      expect(hidden.answers).toBeUndefined();
    });
  });
});
