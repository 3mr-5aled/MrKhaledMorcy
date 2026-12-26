"use client";

import { useCallback, useSyncExternalStore } from "react";

const STORAGE_KEY = "admin:pinned-grades:v1";
const SYNC_EVENT = "admin-pinned-grades-change";
const EMPTY_LIST: readonly string[] = [];

let cachedRaw: string | null = null;
let cachedParsed: readonly string[] = EMPTY_LIST;

function readPinnedGradesSnapshot(): readonly string[] {
  if (typeof window === "undefined") return EMPTY_LIST;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = EMPTY_LIST;
      return cachedParsed;
    }
    const parsed = JSON.parse(raw);
    cachedParsed = Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : EMPTY_LIST;
    return cachedParsed;
  } catch {
    return EMPTY_LIST;
  }
}

function getServerSnapshot(): readonly string[] {
  return EMPTY_LIST;
}

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(SYNC_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(SYNC_EVENT, callback);
  };
}

function writePinnedIds(next: string[]) {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedParsed = next;
    window.dispatchEvent(new Event(SYNC_EVENT));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function selectPinnedGrades<T extends { id: string }>(
  grades: readonly T[],
  pinnedIds: readonly string[],
): T[] {
  const byId = new Map(grades.map((g) => [g.id, g]));
  return pinnedIds
    .map((id) => byId.get(id))
    .filter((g): g is T => Boolean(g));
}

export function usePinnedGrades() {
  const pinnedIds = useSyncExternalStore(
    subscribe,
    readPinnedGradesSnapshot,
    getServerSnapshot,
  );

  const isPinned = useCallback(
    (gradeId: string) => pinnedIds.includes(gradeId),
    [pinnedIds],
  );

  const togglePin = useCallback((gradeId: string) => {
    const current = readPinnedGradesSnapshot();
    const next = current.includes(gradeId)
      ? current.filter((id) => id !== gradeId)
      : [...current, gradeId];
    writePinnedIds(next);
  }, []);

  return {
    pinnedIds,
    isPinned,
    togglePin,
  };
}
