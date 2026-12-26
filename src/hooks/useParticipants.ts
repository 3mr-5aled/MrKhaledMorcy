"use client";

import showToast from "@/lib/toast";
import type { Grade } from "@/types/entities";
import type { ParticipantListItem } from "@/types/quiz";
import { useCallback, useEffect, useMemo, useState } from "react";

export type TrendFilter = "ALL" | "UP" | "STABLE" | "DOWN";

export function useParticipants() {
  const [allParticipants, setAllParticipants] = useState<ParticipantListItem[]>(
    [],
  );
  const [grades, setGrades] = useState<Grade[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [gradeId, setGradeId] = useState("");
  const [trendFilter, setTrendFilter] = useState<TrendFilter>("ALL");
  const [selectedParticipantId, setSelectedParticipantId] = useState<
    string | null
  >(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const refreshParticipants = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/grades", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => {
        if (!controller.signal.aborted) {
          setGrades(Array.isArray(d) ? d : []);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  // Fetch participants (only re-fetches on search or explicit refresh; grade filtering is instant client-side so rail counts stay accurate)
  useEffect(() => {
    const controller = new AbortController();
    const delay = refreshTick > 0 || !search.trim() ? 0 : 250;
    const timer = setTimeout(() => {
      setIsRefreshing(true);
      void (async () => {
        try {
          const params = new URLSearchParams();
          if (search.trim()) params.set("search", search.trim());

          const res = await fetch(`/api/participants?${params.toString()}`, {
            signal: controller.signal,
          });
          if (!res.ok) throw new Error("تعذر جلب بيانات الطلاب");
          const data = await res.json();
          if (!controller.signal.aborted) {
            setAllParticipants(Array.isArray(data) ? data : []);
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") {
            return;
          }
          showToast.error(err instanceof Error ? err.message : "حدث خطأ");
        } finally {
          if (!controller.signal.aborted) {
            setIsLoading(false);
            setIsRefreshing(false);
          }
        }
      })();
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, refreshTick]);

  const getGradeCount = useCallback(
    (gid: string) => allParticipants.filter((p) => p.grade?.id === gid).length,
    [allParticipants],
  );

  const gradeScopedParticipants = useMemo(() => {
    if (!gradeId) return allParticipants;
    return allParticipants.filter((p) => p.grade?.id === gradeId);
  }, [allParticipants, gradeId]);

  const filteredParticipants = useMemo(() => {
    if (trendFilter === "ALL") return gradeScopedParticipants;
    return gradeScopedParticipants.filter((p) => p.trend === trendFilter);
  }, [gradeScopedParticipants, trendFilter]);

  return {
    participants: filteredParticipants,
    totalParticipantsCount: allParticipants.length,
    gradeScopedCount: gradeScopedParticipants.length,
    grades,
    isLoading,
    isRefreshing,
    search,
    setSearch,
    gradeId,
    setGradeId,
    trendFilter,
    setTrendFilter,
    selectedParticipantId,
    setSelectedParticipantId,
    getGradeCount,
    refreshParticipants,
  };
}
