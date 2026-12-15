import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseQuizJsonImport } from "../quizJsonImport";

describe("parseQuizJsonImport", () => {
  it("strips markdown json fences and parses valid multi-section Schema v1", () => {
    const input = [
      "```json",
      JSON.stringify({
        version: 1,
        title: "Unit 1 Exam",
        description: "Answer all questions",
        duration: 30,
        sections: [
          {
            title: "Grammar",
            needsImage: true,
            imageHint: "صورة القاعدة",
            questions: [
              {
                type: "SINGLE_CHOICE",
                prompt: "While I ... home, I met Ali.",
                points: 1,
                options: [
                  { id: "a", text: "walk" },
                  { id: "b", text: "was walking" },
                ],
                correctAnswers: ["B"],
                explanation: "ماضي مستمر",
              },
              {
                type: "MULTIPLE_CHOICE",
                prompt: "Choose TWO answers",
                points: 2,
                options: ["very old", "modern", "antique"],
                correctAnswers: ["very old", "2"],
                needsImage: true,
                imageHint: "صورة السؤال",
              },
            ],
          },
          {
            title: "Writing",
            questions: [
              {
                type: "ESSAY",
                prompt: "Write 100 words.",
                points: 5,
              },
            ],
          },
        ],
      }),
      "```",
    ].join("\n");

    const res = parseQuizJsonImport(input);
    assert.equal(res.success, true);
    if (!res.success) return;

    assert.equal(res.data.title, "Unit 1 Exam");
    assert.equal(res.data.duration, 30);
    assert.equal(res.data.stats.sectionCount, 2);
    assert.equal(res.data.stats.questionCount, 3);
    assert.equal(res.data.stats.totalPoints, 8);
    assert.equal(res.data.stats.needsImageCount, 2);

    assert.deepEqual(res.data.sections[0].questions[0].correctAnswers, ["b"]);
    assert.deepEqual(res.data.sections[0].questions[1].correctAnswers, [
      "a",
      "c",
    ]);
  });

  it("supports flat top-level questions array fallback", () => {
    const input = JSON.stringify({
      title: "Quick Quiz",
      questions: [
        {
          type: "SHORT_ANSWER",
          prompt: "Past tense of go",
          correctAnswers: ["went"],
        },
      ],
    });

    const res = parseQuizJsonImport(input);
    assert.equal(res.success, true);
    if (!res.success) return;

    assert.equal(res.data.sections.length, 1);
    assert.equal(res.data.sections[0].questions.length, 1);
    assert.deepEqual(res.data.sections[0].questions[0].correctAnswers, ["went"]);
  });

  it("rejects empty input and malformed JSON", () => {
    const emptyRes = parseQuizJsonImport("   ");
    assert.equal(emptyRes.success, false);

    const badJsonRes = parseQuizJsonImport("{ invalid json");
    assert.equal(badJsonRes.success, false);
  });

  it("rejects semantic errors in choice questions", () => {
    const fewOptions = parseQuizJsonImport(
      JSON.stringify({
        questions: [
          {
            type: "SINGLE_CHOICE",
            prompt: "Q1",
            options: [{ id: "a", text: "Only one" }],
            correctAnswers: ["a"],
          },
        ],
      }),
    );
    assert.equal(fewOptions.success, false);

    const singleWithTwoAnswers = parseQuizJsonImport(
      JSON.stringify({
        questions: [
          {
            type: "SINGLE_CHOICE",
            prompt: "Q1",
            options: ["One", "Two"],
            correctAnswers: ["a", "b"],
          },
        ],
      }),
    );
    assert.equal(singleWithTwoAnswers.success, false);

    const multiWithNoAnswers = parseQuizJsonImport(
      JSON.stringify({
        questions: [
          {
            type: "MULTIPLE_CHOICE",
            prompt: "Q1",
            options: ["One", "Two"],
            correctAnswers: [],
          },
        ],
      }),
    );
    assert.equal(multiWithNoAnswers.success, false);
  });
});
