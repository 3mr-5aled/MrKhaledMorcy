import type { StoredQuizAnswer } from "@/types/quiz";

/** Returns a Fisher-Yates shuffled shallow copy of `items`. */
export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function setSingleOptionAnswer(
  prev: Record<string, StoredQuizAnswer>,
  questionId: string,
  optionId: string,
): Record<string, StoredQuizAnswer> {
  return {
    ...prev,
    [questionId]: {
      selectedOptions: [optionId],
      textAnswer: prev[questionId]?.textAnswer ?? "",
    },
  };
}

export function toggleMultiOptionAnswer(
  prev: Record<string, StoredQuizAnswer>,
  questionId: string,
  optionId: string,
  maxSelections: number,
): Record<string, StoredQuizAnswer> {
  const current = prev[questionId]?.selectedOptions ?? [];
  const exists = current.includes(optionId);
  let next: string[];
  if (exists) {
    next = current.filter((id) => id !== optionId);
  } else if (current.length < maxSelections) {
    next = [...current, optionId];
  } else {
    return prev;
  }
  return {
    ...prev,
    [questionId]: {
      selectedOptions: next,
      textAnswer: prev[questionId]?.textAnswer ?? "",
    },
  };
}

export function setTextAnswerValue(
  prev: Record<string, StoredQuizAnswer>,
  questionId: string,
  text: string,
): Record<string, StoredQuizAnswer> {
  return {
    ...prev,
    [questionId]: {
      selectedOptions: prev[questionId]?.selectedOptions ?? [],
      textAnswer: text,
    },
  };
}

export function toggleFlaggedQuestionId(
  prev: string[],
  questionId: string,
): string[] {
  return prev.includes(questionId)
    ? prev.filter((id) => id !== questionId)
    : [...prev, questionId];
}
