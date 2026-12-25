import { describe, expect, it } from "vitest";
import {
  clearQuizDraft,
  loadActiveQuizDraft,
  loadQuizDraftByPhone,
  saveQuizDraft,
  type StorageLike,
} from "./quizDraftStorage";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, val) => {
      map.set(key, val);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe("Quiz Draft Storage & Timer Persistence", () => {
  const quizId = "quiz_1";
  const baseNow = new Date("2026-12-26T10:00:00.000Z").getTime();

  it("auto-resumes exact remainingSeconds and answers after refresh even with 0 answers", () => {
    const storage = createMemoryStorage();
    saveQuizDraft(
      quizId,
      {
        inProgress: true,
        startedAt: "2026-12-26T09:57:00.000Z",
        remainingSeconds: 1020, // 17:00 left out of 20:00
        name: "أحمد علي",
        phone: "01012345678",
        parentPhone: "",
        answers: {},
        flaggedQuestions: ["q1"],
        sectionOrder: { s1: ["q2", "q1"] },
        optionOrder: {},
      },
      storage,
      baseNow,
    );

    // Simulate reload 10 minutes later (e.g. after internet disconnect & reconnect)
    const laterNow = baseNow + 10 * 60 * 1000;
    const restored = loadActiveQuizDraft(quizId, 20, storage, laterNow);

    expect(restored).not.toBeNull();
    expect(restored?.inProgress).toBe(true);
    expect(restored?.remainingSeconds).toBe(1020); // Exact time before disconnect!
    expect(restored?.flaggedQuestions).toEqual(["q1"]);
    expect(restored?.sectionOrder).toEqual({ s1: ["q2", "q1"] });
  });

  it("isolates drafts per student phone number without resetting an existing student's timer", () => {
    const storage = createMemoryStorage();
    saveQuizDraft(
      quizId,
      {
        inProgress: true,
        startedAt: "2026-12-26T09:50:00.000Z",
        remainingSeconds: 600,
        name: "طالب أ",
        phone: "01012345678",
        parentPhone: "",
        answers: {
          q1: { selectedOptions: ["b"], textAnswer: "" },
        },
        flaggedQuestions: [],
        sectionOrder: {},
        optionOrder: {},
      },
      storage,
      baseNow,
    );

    // Different student has no prior draft
    expect(
      loadQuizDraftByPhone(quizId, "01199999999", 20, storage, baseNow),
    ).toBeNull();

    // Returning student retains exact remaining timer & answers
    const studentAReturned = loadQuizDraftByPhone(
      quizId,
      "01012345678",
      20,
      storage,
      baseNow + 30_000,
    );
    expect(studentAReturned?.remainingSeconds).toBe(600);
    expect(studentAReturned?.answers.q1?.selectedOptions).toEqual(["b"]);
  });

  it("clamps remainingSeconds if quiz duration was shortened and expires drafts older than 24h", () => {
    const storage = createMemoryStorage();
    saveQuizDraft(
      quizId,
      {
        inProgress: true,
        startedAt: "2026-12-26T09:50:00.000Z",
        remainingSeconds: 1500,
        name: "سارة",
        phone: "01212345678",
        parentPhone: "",
        answers: {},
        flaggedQuestions: [],
        sectionOrder: {},
        optionOrder: {},
      },
      storage,
      baseNow,
    );

    // Quiz duration reduced to 10 min (600s) -> clamped to 600s
    const clamped = loadActiveQuizDraft(quizId, 10, storage, baseNow + 1000);
    expect(clamped?.remainingSeconds).toBe(600);

    // Over 24 hours later -> expired and removed
    const expired = loadActiveQuizDraft(
      quizId,
      10,
      storage,
      baseNow + 25 * 60 * 60 * 1000,
    );
    expect(expired).toBeNull();
  });

  it("migrates legacy quiz_draft_<quizId> records and clears cleanly after submit", () => {
    const storage = createMemoryStorage();
    storage.setItem(
      `quiz_draft_${quizId}`,
      JSON.stringify({
        startedAt: new Date(baseNow - 120_000).toISOString(), // 2 min elapsed
        name: "يوسف",
        phone: "01512345678",
        parentPhone: "",
        answers: { q1: { selectedOptions: ["a"], textAnswer: "" } },
      }),
    );

    const migrated = loadActiveQuizDraft(quizId, 10, storage, baseNow);
    expect(migrated).not.toBeNull();
    expect(migrated?.remainingSeconds).toBe(480); // 10m - 2m = 8m = 480s
    expect(migrated?.answers.q1?.selectedOptions).toEqual(["a"]);

    clearQuizDraft(quizId, "01512345678", storage);
    expect(loadActiveQuizDraft(quizId, 10, storage, baseNow)).toBeNull();
    expect(
      loadQuizDraftByPhone(quizId, "01512345678", 10, storage, baseNow),
    ).toBeNull();
  });
});
