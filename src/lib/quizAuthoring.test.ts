import { describe, expect, it } from "vitest";
import {
  calculateQuizTotalPoints,
  getDefaultResultVisibility,
  planQuizGraphSync,
  validateExistingQuizForPublish,
  validateQuizSectionsSemantics,
} from "./quizAuthoring";
import { parseQuizJsonImport } from "./quizJsonImport";

describe("Quiz Authoring Module", () => {
  describe("validateQuizSectionsSemantics", () => {
    it("allows incomplete choice keys in DRAFT mode while still rejecting >1 answer on SINGLE_CHOICE", () => {
      const draftSections = [
        {
          questions: [
            {
              type: "SINGLE_CHOICE" as const,
              prompt: "Draft question",
              options: [],
              correctAnswers: [],
            },
          ],
        },
      ];
      expect(
        validateQuizSectionsSemantics(draftSections, { strict: false }).valid,
      ).toBe(true);

      const badSingleChoice = [
        {
          questions: [
            {
              type: "SINGLE_CHOICE" as const,
              prompt: "Bad single",
              options: [
                { id: "a", text: "A" },
                { id: "b", text: "B" },
              ],
              correctAnswers: ["a", "b"],
            },
          ],
        },
      ];
      expect(
        validateQuizSectionsSemantics(badSingleChoice, { strict: false }).valid,
      ).toBe(false);
    });

    it("enforces complete options and valid answer keys in strict mode", () => {
      const missingKey = [
        {
          questions: [
            {
              type: "SINGLE_CHOICE" as const,
              prompt: "Choose",
              options: [
                { id: "a", text: "A" },
                { id: "b", text: "B" },
              ],
              correctAnswers: ["z"],
            },
          ],
        },
      ];
      expect(
        validateQuizSectionsSemantics(missingKey, { strict: true }).valid,
      ).toBe(false);

      const validAll = [
        {
          questions: [
            {
              type: "SINGLE_CHOICE" as const,
              prompt: "Q1",
              options: [
                { id: "a", text: "A" },
                { id: "b", text: "B" },
              ],
              correctAnswers: ["a"],
            },
            {
              type: "MULTIPLE_CHOICE" as const,
              prompt: "Q2",
              options: [
                { id: "a", text: "A" },
                { id: "b", text: "B" },
                { id: "c", text: "C" },
              ],
              correctAnswers: ["a", "c"],
            },
            {
              type: "SHORT_ANSWER" as const,
              prompt: "Q3",
              options: [],
              correctAnswers: ["answer"],
            },
            {
              type: "ESSAY" as const,
              prompt: "Q4",
              options: [],
              correctAnswers: [],
            },
          ],
        },
      ];
      expect(
        validateQuizSectionsSemantics(validAll, { strict: true }).valid,
      ).toBe(true);
    });

    it("rejects status-only publish when existing draft questions are empty or incomplete", () => {
      expect(validateExistingQuizForPublish([]).valid).toBe(false);
      expect(
        validateExistingQuizForPublish([
          {
            type: "SINGLE_CHOICE",
            prompt: "Unfinished",
            options: [{ id: "a", text: "Only one" }],
            correctAnswers: [],
          },
        ]).valid,
      ).toBe(false);
      expect(
        validateExistingQuizForPublish([
          {
            type: "SINGLE_CHOICE",
            prompt: "Complete",
            options: [
              { id: "a", text: "A" },
              { id: "b", text: "B" },
            ],
            correctAnswers: ["a"],
          },
        ]).valid,
      ).toBe(true);
    });
  });

  describe("planQuizGraphSync", () => {
    const oldQuestions = [
      { id: "q1", type: "SINGLE_CHOICE", points: 1, correctAnswers: ["a"] },
      { id: "q2", type: "ESSAY", points: 5, correctAnswers: [] },
    ];

    it("does not flag needsRegrade when only prompt or explanation changes", () => {
      const plan = planQuizGraphSync(
        oldQuestions,
        ["sec-1", "sec-old"],
        [
          {
            id: "sec-1",
            needsImage: false,
            order: 0,
            questions: [
              {
                id: "q1",
                type: "SINGLE_CHOICE",
                prompt: "Updated prompt",
                points: 1,
                options: [
                  { id: "a", text: "A" },
                  { id: "b", text: "B" },
                ],
                correctAnswers: ["a"],
                needsImage: false,
                isRequired: true,
                order: 0,
              },
            ],
          },
        ],
        12,
      );

      expect(plan.needsRegrade).toBe(false);
      expect(plan.sectionsToDelete).toEqual(["sec-old"]);
      expect(plan.questionsToDelete).toEqual(["q2"]);
      expect(plan.totalPoints).toBe(1);
    });

    it("flags needsRegrade when points, type, or correctAnswers change and attempts exist", () => {
      const withAttempts = planQuizGraphSync(
        oldQuestions,
        ["sec-1"],
        [
          {
            id: "sec-1",
            needsImage: false,
            order: 0,
            questions: [
              {
                id: "q1",
                type: "SINGLE_CHOICE",
                prompt: "Same",
                points: 2,
                options: [
                  { id: "a", text: "A" },
                  { id: "b", text: "B" },
                ],
                correctAnswers: ["b"],
                needsImage: false,
                isRequired: true,
                order: 0,
              },
            ],
          },
        ],
        4,
      );
      expect(withAttempts.needsRegrade).toBe(true);

      const withoutAttempts = planQuizGraphSync(
        oldQuestions,
        ["sec-1"],
        [
          {
            id: "sec-1",
            needsImage: false,
            order: 0,
            questions: [
              {
                id: "q1",
                type: "SINGLE_CHOICE",
                prompt: "Same",
                points: 2,
                options: [],
                correctAnswers: ["b"],
                needsImage: false,
                isRequired: true,
                order: 0,
              },
            ],
          },
        ],
        0,
      );
      expect(withoutAttempts.needsRegrade).toBe(false);
    });
  });

  describe("calculateQuizTotalPoints, getDefaultResultVisibility & parseQuizJsonImport", () => {
    it("computes total points and default visibility", () => {
      expect(
        calculateQuizTotalPoints([
          { questions: [{ points: 1 }, { points: 2.5 }] },
          { questions: [{ points: 5 }] },
        ]),
      ).toBe(8.5);
      expect(getDefaultResultVisibility("EXAM")).toBe("IMMEDIATE_SCORE_ONLY");
      expect(getDefaultResultVisibility("LESSON")).toBe(
        "IMMEDIATE_WITH_ANSWERS",
      );
    });

    it("strips markdown fences and normalizes Gemini JSON import", () => {
      const raw = [
        "```json",
        JSON.stringify({
          title: "Unit 1 Quiz",
          questions: [
            {
              type: "SINGLE_CHOICE",
              prompt: "He ___ to school.",
              points: 2,
              options: ["go", "goes"],
              correctAnswers: ["goes"],
            },
          ],
        }),
        "```",
      ].join("\n");

      const parsed = parseQuizJsonImport(raw);
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.stats.totalPoints).toBe(2);
        expect(parsed.data.sections[0].questions[0].correctAnswers).toEqual([
          "b",
        ]);
      }
    });
  });
});
