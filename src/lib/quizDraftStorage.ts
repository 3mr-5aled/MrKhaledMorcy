import { normalizeEgyptianPhone } from "@/lib/phoneUtils";
import type { StoredQuizAnswer } from "@/types/quiz";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface StoredQuizDraft {
  version: 2;
  inProgress: boolean;
  startedAt: string;
  savedAt: string;
  remainingSeconds: number | null;
  name: string;
  phone: string;
  parentPhone: string;
  answers: Record<string, StoredQuizAnswer>;
  flaggedQuestions: string[];
  sectionOrder: Record<string, string[]>;
  optionOrder: Record<string, string[]>;
}

const MAX_DRAFT_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

function activePointerKey(quizId: string): string {
  return `quiz_active_phone_${quizId}`;
}

function phoneDraftKey(quizId: string, normalizedPhone: string): string {
  return `quiz_draft_${quizId}_${normalizedPhone}`;
}

function legacyDraftKey(quizId: string): string {
  return `quiz_draft_${quizId}`;
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function clampRemainingSeconds(
  rawRemaining: unknown,
  durationMinutes: number | null | undefined,
  startedAt: string | undefined,
  nowMs: number,
): number | null {
  if (!durationMinutes || durationMinutes <= 0) return null;
  const maxSec = durationMinutes * 60;

  if (typeof rawRemaining === "number" && Number.isFinite(rawRemaining)) {
    return Math.max(0, Math.min(maxSec, Math.floor(rawRemaining)));
  }

  // Fallback for legacy drafts that only persisted startedAt
  if (startedAt) {
    const startMs = new Date(startedAt).getTime();
    if (!Number.isNaN(startMs)) {
      const elapsedSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
      return Math.max(0, maxSec - elapsedSec);
    }
  }

  return maxSec;
}

function parseDraftRecord(
  raw: string | null,
  durationMinutes: number | null | undefined,
  nowMs: number,
): StoredQuizDraft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredQuizDraft> & {
      startedAt?: string;
    };
    const normalizedPhone = normalizeEgyptianPhone(parsed.phone || "");
    if (!normalizedPhone) return null;

    const savedAtStr = parsed.savedAt || parsed.startedAt;
    if (savedAtStr) {
      const savedMs = new Date(savedAtStr).getTime();
      if (!Number.isNaN(savedMs) && nowMs - savedMs > MAX_DRAFT_AGE_MS) {
        return null;
      }
    }

    const remainingSeconds = clampRemainingSeconds(
      parsed.remainingSeconds,
      durationMinutes,
      parsed.startedAt,
      nowMs,
    );

    return {
      version: 2,
      inProgress: parsed.inProgress ?? true,
      startedAt: parsed.startedAt || new Date(nowMs).toISOString(),
      savedAt: savedAtStr || new Date(nowMs).toISOString(),
      remainingSeconds,
      name: typeof parsed.name === "string" ? parsed.name : "",
      phone: normalizedPhone,
      parentPhone:
        typeof parsed.parentPhone === "string" ? parsed.parentPhone : "",
      answers:
        parsed.answers && typeof parsed.answers === "object"
          ? parsed.answers
          : {},
      flaggedQuestions: Array.isArray(parsed.flaggedQuestions)
        ? parsed.flaggedQuestions
        : [],
      sectionOrder:
        parsed.sectionOrder && typeof parsed.sectionOrder === "object"
          ? parsed.sectionOrder
          : {},
      optionOrder:
        parsed.optionOrder && typeof parsed.optionOrder === "object"
          ? parsed.optionOrder
          : {},
    };
  } catch {
    return null;
  }
}

/**
 * Loads the currently active in-progress draft for a quiz (for auto-resume after refresh or reconnect).
 * Also migrates legacy `quiz_draft_<quizId>` records seamlessly.
 */
export function loadActiveQuizDraft(
  quizId: string,
  durationMinutes: number | null | undefined,
  storage: StorageLike | null = getDefaultStorage(),
  nowMs = Date.now(),
): StoredQuizDraft | null {
  if (!storage) return null;
  try {
    const activePhone = storage.getItem(activePointerKey(quizId));
    if (activePhone) {
      const draft = parseDraftRecord(
        storage.getItem(phoneDraftKey(quizId, activePhone)),
        durationMinutes,
        nowMs,
      );
      if (draft) return draft;
      storage.removeItem(activePointerKey(quizId));
      storage.removeItem(phoneDraftKey(quizId, activePhone));
    }

    // Legacy fallback migration
    const legacyRaw = storage.getItem(legacyDraftKey(quizId));
    if (legacyRaw) {
      const legacyDraft = parseDraftRecord(legacyRaw, durationMinutes, nowMs);
      storage.removeItem(legacyDraftKey(quizId));
      if (legacyDraft) {
        saveQuizDraft(quizId, legacyDraft, storage, nowMs);
        return legacyDraft;
      }
    }
  } catch {
    // Ignore storage read errors (e.g. private browsing)
  }
  return null;
}

/**
 * Loads an existing draft for a specific student's normalized phone number
 * so switching users or revisiting the start screen never resets their timer or answers.
 */
export function loadQuizDraftByPhone(
  quizId: string,
  phone: string,
  durationMinutes: number | null | undefined,
  storage: StorageLike | null = getDefaultStorage(),
  nowMs = Date.now(),
): StoredQuizDraft | null {
  if (!storage) return null;
  const normalizedPhone = normalizeEgyptianPhone(phone);
  if (!normalizedPhone) return null;

  try {
    const draft = parseDraftRecord(
      storage.getItem(phoneDraftKey(quizId, normalizedPhone)),
      durationMinutes,
      nowMs,
    );
    if (!draft) {
      storage.removeItem(phoneDraftKey(quizId, normalizedPhone));
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

/** Persists the student's quiz draft and marks it as the active session for auto-resume. */
export function saveQuizDraft(
  quizId: string,
  draft: Omit<StoredQuizDraft, "version" | "savedAt">,
  storage: StorageLike | null = getDefaultStorage(),
  nowMs = Date.now(),
): void {
  if (!storage) return;
  const normalizedPhone = normalizeEgyptianPhone(draft.phone);
  if (!normalizedPhone) return;

  const record: StoredQuizDraft = {
    ...draft,
    phone: normalizedPhone,
    version: 2,
    savedAt: new Date(nowMs).toISOString(),
  };

  try {
    storage.setItem(
      phoneDraftKey(quizId, normalizedPhone),
      JSON.stringify(record),
    );
    if (record.inProgress) {
      storage.setItem(activePointerKey(quizId), normalizedPhone);
    }
  } catch {
    // Ignore storage quota errors
  }
}

/** Permanently clears a student's draft after successful submission or attempt-limit completion. */
export function clearQuizDraft(
  quizId: string,
  phone?: string | null,
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    const activePhone = storage.getItem(activePointerKey(quizId));
    const normalized = phone ? normalizeEgyptianPhone(phone) : activePhone;
    if (normalized) {
      storage.removeItem(phoneDraftKey(quizId, normalized));
    }
    if (!normalized || activePhone === normalized) {
      storage.removeItem(activePointerKey(quizId));
    }
    storage.removeItem(legacyDraftKey(quizId));
  } catch {
    // Ignore
  }
}
