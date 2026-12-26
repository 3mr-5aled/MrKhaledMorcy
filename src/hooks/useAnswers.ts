"use client";

import showToast from "@/lib/toast";
import { toSafeYouTubeEmbedUrl } from "@/lib/urlSafety";
import type { Answer, Grade, Unit } from "@/types/entities";
import { useEffect, useMemo, useState } from "react";

export function getAnswerGradeId(answer: Answer): string {
  return answer.gradeId || answer.lesson?.unit?.gradeId || "";
}

export function getAnswerUnitId(answer: Answer): string {
  return answer.unitId || answer.lesson?.unitId || "";
}

export function useAnswers() {
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [gradeUnits, setGradeUnits] = useState<Unit[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [previewAnswer, setPreviewAnswer] = useState<Answer | null>(null);

  // Pagination & filters
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedGradeId, setSelectedGradeIdState] = useState("");
  const [filterUnitId, setFilterUnitIdState] = useState("");
  const [searchQuery, setSearchQueryState] = useState("");
  const [filterType, setFilterTypeState] = useState<string>("");
  const [filterCategory, setFilterCategoryState] = useState<string>("");
  const [filterStatus, setFilterStatusState] = useState<string>("");
  const itemsPerPage = 10;

  const setSelectedGradeId = (gradeId: string) => {
    setSelectedGradeIdState(gradeId);
    setFilterUnitIdState("");
    setCurrentPage(1);
    if (!gradeId) setGradeUnits([]);
  };

  const setFilterUnitId = (unitId: string) => {
    setFilterUnitIdState(unitId);
    setCurrentPage(1);
  };

  const setSearchQuery = (value: string) => {
    setSearchQueryState(value);
    setCurrentPage(1);
  };

  const setFilterType = (value: string) => {
    setFilterTypeState(value);
    setCurrentPage(1);
  };

  const setFilterCategory = (value: string) => {
    setFilterCategoryState(value);
    setCurrentPage(1);
  };

  const setFilterStatus = (value: string) => {
    setFilterStatusState(value);
    setCurrentPage(1);
  };

  const getYouTubeEmbedUrl = (url: string) => toSafeYouTubeEmbedUrl(url) ?? "";

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const [answersRes, gradesRes] = await Promise.all([
          fetch("/api/answers", { signal: controller.signal }),
          fetch("/api/grades", { signal: controller.signal }),
        ]);
        if (!answersRes.ok) {
          throw new Error("Failed to fetch answers");
        }
        const [answersData, gradesData] = await Promise.all([
          answersRes.json(),
          gradesRes.ok ? gradesRes.json() : Promise.resolve([]),
        ]);
        if (controller.signal.aborted) return;

        const safeAnswers = Array.isArray(answersData) ? answersData : [];
        setAnswers(safeAnswers);
        setGrades(Array.isArray(gradesData) ? gradesData : []);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        showToast.error("حدث خطأ أثناء جلب البيانات");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, []);

  // Load units for the selected grade on demand so teacher can narrow by unit
  useEffect(() => {
    if (!selectedGradeId) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch(
          `/api/units?gradeId=${encodeURIComponent(selectedGradeId)}`,
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!controller.signal.aborted) {
          const list = Array.isArray(data) ? (data as Unit[]) : [];
          setGradeUnits([...list].sort((a, b) => a.order - b.order));
        }
      } catch {
        // Ignore abort / transient errors
      }
    })();
    return () => controller.abort();
  }, [selectedGradeId]);

  const getGradeCount = (gradeId: string) =>
    answers.filter((a) => getAnswerGradeId(a) === gradeId).length;

  const filteredAnswers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return answers
      .filter((answer) => {
        if (selectedGradeId && getAnswerGradeId(answer) !== selectedGradeId) {
          return false;
        }
        if (filterUnitId && getAnswerUnitId(answer) !== filterUnitId) {
          return false;
        }
        const matchesSearch =
          !q ||
          answer.title.toLowerCase().includes(q) ||
          Boolean(answer.description?.toLowerCase().includes(q));
        const matchesType =
          !filterType ||
          answer.type === filterType ||
          (filterType === "EXTERNAL_LINK" && answer.type === "DRIVE");
        const matchesCategory =
          !filterCategory || answer.categoryType === filterCategory;
        const matchesStatus = !filterStatus || answer.status === filterStatus;
        return (
          matchesSearch && matchesType && matchesCategory && matchesStatus
        );
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }, [
    answers,
    selectedGradeId,
    filterUnitId,
    searchQuery,
    filterType,
    filterCategory,
    filterStatus,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAnswers.length / itemsPerPage),
  );
  const safePage = Math.min(currentPage, totalPages);
  const paginatedAnswers = filteredAnswers.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage,
  );

  return {
    answers,
    grades,
    gradeUnits,
    isLoading,
    previewAnswer,
    setPreviewAnswer,
    selectedGradeId,
    setSelectedGradeId,
    filterUnitId,
    setFilterUnitId,
    currentPage: safePage,
    setCurrentPage,
    totalPages,
    searchQuery,
    setSearchQuery,
    filterType,
    setFilterType,
    filterCategory,
    setFilterCategory,
    filterStatus,
    setFilterStatus,
    itemsPerPage,
    getYouTubeEmbedUrl,
    getGradeCount,
    filteredAnswers,
    paginatedAnswers,
  };
}
