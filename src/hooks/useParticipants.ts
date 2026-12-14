"use client";

import showToast from "@/lib/toast";
import type { ParticipantListItem } from "@/types/quiz";
import { useCallback, useEffect, useState } from "react";

export function useParticipants() {
  const [participants, setParticipants] = useState<ParticipantListItem[]>([]);
  const [grades, setGrades] = useState<Array<{ id: string; name: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [gradeId, setGradeId] = useState("");
  const [selectedParticipantId, setSelectedParticipantId] = useState<
    string | null
  >(null);

  const fetchParticipants = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (gradeId) params.set("gradeId", gradeId);

      const res = await fetch(`/api/participants?${params.toString()}`);
      if (!res.ok) throw new Error("تعذر جلب بيانات الطلاب");
      setParticipants(await res.json());
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    } finally {
      setIsLoading(false);
    }
  }, [search, gradeId]);

  useEffect(() => {
    fetch("/api/grades")
      .then((r) => r.json())
      .then((d) => setGrades(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchParticipants();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchParticipants]);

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
