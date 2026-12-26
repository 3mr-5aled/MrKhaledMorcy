"use client";

import showToast from "@/lib/toast";
import type { ParticipantListItem } from "@/types/quiz";
import { useEffect, useState } from "react";

export function useParticipants() {
  const [participants, setParticipants] = useState<ParticipantListItem[]>([]);
  const [grades, setGrades] = useState<Array<{ id: string; name: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [gradeId, setGradeId] = useState("");
  const [selectedParticipantId, setSelectedParticipantId] = useState<
    string | null
  >(null);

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

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setIsLoading(true);
      void (async () => {
        try {
          const params = new URLSearchParams();
          if (search.trim()) params.set("search", search.trim());
          if (gradeId) params.set("gradeId", gradeId);

          const res = await fetch(`/api/participants?${params.toString()}`, {
            signal: controller.signal,
          });
          if (!res.ok) throw new Error("تعذر جلب بيانات الطلاب");
          const data = await res.json();
          if (!controller.signal.aborted) {
            setParticipants(Array.isArray(data) ? data : []);
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") {
            return;
          }
          showToast.error(err instanceof Error ? err.message : "حدث خطأ");
        } finally {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        }
      })();
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, gradeId]);

  return {
    participants,
    grades,
    isLoading,
    search,
    setSearch,
    gradeId,
    setGradeId,
    selectedParticipantId,
    setSelectedParticipantId,
  };
}
