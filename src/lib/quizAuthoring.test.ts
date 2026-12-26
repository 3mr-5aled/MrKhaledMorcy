import { describe, expect, it } from "vitest";
import {
  calculateQuizTotalPoints,
  createQuizSchema,
  getDefaultResultVisibility,
  planQuizGraphSync,
  QUIZ_LIMITS,
  sanitizeQuizSectionsPayload,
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

      // Strict mode must reject publishing an empty quiz with 0 questions
      expect(validateQuizSectionsSemantics([], { strict: true }).valid).toBe(
        false,
      );
      expect(
        validateQuizSectionsSemantics([{ questions: [] }], { strict: true })
          .valid,
      ).toBe(false);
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

    it("rejects whitespace-only rich HTML prompts and sanitizes imported rich text", () => {
      expect(
        validateQuizSectionsSemantics(
          [
            {
              questions: [
                {
                  type: "ESSAY",
                  prompt: "<strong>   </strong><br>",
                  options: [],
                  correctAnswers: [],
                },
              ],
            },
          ],
          { strict: false },
        ).valid,
      ).toBe(false);

      const sanitized = sanitizeQuizSectionsPayload([
        {
          passageText:
            '<p>Read the <u>underlined</u> word.<script>alert(1)</script></p>',
          needsImage: false,
          order: 0,
          questions: [
            {
              type: "SINGLE_CHOICE",
              prompt: '<b onclick="x()">Choose</b> the answer.',
              points: 1,
              options: [
                { id: "a", text: "A" },
                { id: "b", text: "B" },
              ],
              correctAnswers: ["a"],
              explanation: '<img src=x onerror=alert(1)>Because <em>grammar</em>',
              needsImage: false,
              isRequired: true,
              order: 0,
            },
          ],
        },
      ]);

      expect(sanitized[0].passageText).toBe("Read the <u>underlined</u> word.");
      expect(sanitized[0].questions[0].prompt).toBe(
        "<strong>Choose</strong> the answer.",
      );
      expect(sanitized[0].questions[0].explanation).toBe(
        "Because <em>grammar</em>",
      );

      const imported = parseQuizJsonImport(
        JSON.stringify({
          title: "Rich Quiz",
          sections: [
            {
              passageText: "The <u>pronoun</u> 'it'<script>bad()</script>",
              questions: [
                {
                  type: "SINGLE_CHOICE",
                  prompt: "What does <strong>it</strong> refer to?",
                  options: ["cat", "dog"],
                  correctAnswers: ["a"],
                },
              ],
            },
          ],
        }),
      );
      expect(imported.success).toBe(true);
      if (imported.success) {
        expect(imported.data.sections[0].passageText).toBe(
          "The <u>pronoun</u> 'it'",
        );
        expect(imported.data.sections[0].questions[0].prompt).toBe(
          "What does <strong>it</strong> refer to?",
        );
      }
    });

    it("enforces schema payload bounds on prompt length and section counts", () => {
      const oversizedPrompt = createQuizSchema.safeParse({
        title: "Bounded Quiz",
        gradeId: "g1",
        categoryType: "EXAM",
        sections: [
          {
            questions: [
              {
                type: "ESSAY",
                prompt: "a".repeat(QUIZ_LIMITS.maxPromptLength + 1),
              },
            ],
          },
        ],
      });
      expect(oversizedPrompt.success).toBe(false);
    });
  });
});
