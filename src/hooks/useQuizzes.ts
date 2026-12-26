"use client";

import { egyptWallClockDateToUTC, toEgyptTime } from "@/lib/dateUtils";
import showToast from "@/lib/toast";
import { isSafeGoogleFormUrl } from "@/lib/urlSafety";
import type { Grade, Lesson, Unit } from "@/types/entities";
import type { NativeQuizDTO } from "@/types/quiz";
import { useCallback, useEffect, useMemo, useState } from "react";

export type AdminQuizItem = Omit<NativeQuizDTO, "sections"> & {
  sections?: NativeQuizDTO["sections"];
};

export interface QuizFormData {
  title: string;
  description: string;
  googleFormUrl: string;
  lessonId: string;
  unitId: string;
  gradeId: string;
  categoryType: "LESSON" | "UNIT_EXERCISE" | "EXAM" | "OTHER";
  customTitle: string;
  duration: number | null;
  order: number;
  publishAt: Date | null;
  status: "DRAFT" | "SCHEDULED" | "PUBLISHED";
  isVisible: boolean;
}

const emptyForm: QuizFormData = {
  title: "",
  description: "",
  googleFormUrl: "",
  lessonId: "",
  unitId: "",
  gradeId: "",
  categoryType: "LESSON",
  customTitle: "",
  duration: null,
  order: 0,
  publishAt: null,
  status: "DRAFT",
  isVisible: true,
};

export function getQuizGradeId(quiz: AdminQuizItem): string {
  return (
    quiz.gradeId || quiz.unit?.gradeId || quiz.lesson?.unit?.gradeId || ""
  );
}

export function getQuizUnitId(quiz: AdminQuizItem): string {
  return quiz.unitId || quiz.lesson?.unitId || "";
}

export function useQuizzes() {
  const [quizzes, setQuizzes] = useState<AdminQuizItem[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [filterGradeUnits, setFilterGradeUnits] = useState<Unit[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<AdminQuizItem | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    show: boolean;
    id: string | null;
  }>({ show: false, id: null });

  const [formData, setFormData] = useState<QuizFormData>(emptyForm);
  const [selectedGrade, setSelectedGrade] = useState("");
  const [selectedUnit, setSelectedUnit] = useState("");

  // List filters & pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [filterGradeId, setFilterGradeIdState] = useState("");
  const [filterUnitId, setFilterUnitIdState] = useState("");
  const [searchQuery, setSearchQueryState] = useState("");
  const [filterCategory, setFilterCategoryState] = useState<string>("");
  const [filterStatus, setFilterStatusState] = useState<string>("");
  const [filterMode, setFilterModeState] = useState<string>("");
  const [filterPendingOnly, setFilterPendingOnlyState] = useState(false);
  const itemsPerPage = 10;

  const setFilterGradeId = (gradeId: string) => {
    setFilterGradeIdState(gradeId);
    setFilterUnitIdState("");
    setCurrentPage(1);
    if (!gradeId) setFilterGradeUnits([]);
  };
  const setFilterUnitId = (unitId: string) => {
    setFilterUnitIdState(unitId);
    setCurrentPage(1);
  };
  const setSearchQuery = (value: string) => {
    setSearchQueryState(value);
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
  const setFilterMode = (value: string) => {
    setFilterModeState(value);
    setCurrentPage(1);
  };
  const setFilterPendingOnly = (value: boolean) => {
    setFilterPendingOnlyState(value);
    setCurrentPage(1);
  };

  const fetchData = useCallback(async () => {
    try {
      const [quizzesRes, gradesRes] = await Promise.all([
        fetch("/api/quizzes"),
        fetch("/api/grades"),
      ]);

      if (!quizzesRes.ok || !gradesRes.ok) {
        throw new Error("Failed to fetch data");
      }

      const [quizzesData, gradesData] = await Promise.all([
        quizzesRes.json(),
        gradesRes.json(),
      ]);

      const safeQuizzes: AdminQuizItem[] = Array.isArray(quizzesData)
        ? quizzesData
        : [];
      setQuizzes(safeQuizzes);
      setGrades(Array.isArray(gradesData) ? gradesData : []);
    } catch {
      showToast.error("حدث خطأ أثناء جلب البيانات");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const [quizzesRes, gradesRes] = await Promise.all([
          fetch("/api/quizzes", { signal: controller.signal }),
          fetch("/api/grades", { signal: controller.signal }),
        ]);

        if (!quizzesRes.ok || !gradesRes.ok) {
          throw new Error("Failed to fetch data");
        }

        const [quizzesData, gradesData] = await Promise.all([
          quizzesRes.json(),
          gradesRes.json(),
        ]);
        if (controller.signal.aborted) return;

        setQuizzes(Array.isArray(quizzesData) ? quizzesData : []);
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

  // Load units for the active rail grade filter
  useEffect(() => {
    if (!filterGradeId) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch(
          `/api/units?gradeId=${encodeURIComponent(filterGradeId)}`,
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!controller.signal.aborted) {
          const list = Array.isArray(data) ? (data as Unit[]) : [];
          setFilterGradeUnits([...list].sort((a, b) => a.order - b.order));
        }
      } catch {
        // Ignore abort / transient errors
      }
    })();
    return () => controller.abort();
  }, [filterGradeId]);

  const handleGradeChange = async (gradeId: string) => {
    setSelectedGrade(gradeId);
    setSelectedUnit("");
    setFormData((prev) => ({
      ...prev,
      lessonId: "",
      unitId: "",
      gradeId: gradeId || "",
    }));

    if (!gradeId) {
      setUnits([]);
      setLessons([]);
      return;
    }

    try {
      const res = await fetch(`/api/units?gradeId=${gradeId}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setUnits(Array.isArray(data) ? data : []);
      setLessons([]);
    } catch {
      showToast.error("حدث خطأ أثناء جلب الوحدات");
    }
  };

  const handleUnitChange = async (unitId: string) => {
    setSelectedUnit(unitId);
    setFormData((prev) => ({ ...prev, lessonId: "", unitId: unitId || "" }));

    if (!unitId) {
      setLessons([]);
      return;
    }

    try {
      const res = await fetch(`/api/lessons?unitId=${unitId}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setLessons(Array.isArray(data) ? data : []);
    } catch {
      showToast.error("حدث خطأ أثناء جلب الدروس");
    }
  };

  const resetForm = () => {
    setFormData(emptyForm);
    setSelectedGrade("");
    setSelectedUnit("");
    setUnits([]);
    setLessons([]);
    setEditingQuiz(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      showToast.error("العنوان مطلوب");
      return;
    }

    if (!formData.googleFormUrl.trim()) {
      showToast.error("رابط Google Form مطلوب");
      return;
    }

    if (!isSafeGoogleFormUrl(formData.googleFormUrl)) {
      showToast.error(
        "رابط Google Form غير صالح (يجب أن يبدأ بـ https://docs.google.com/forms/...)",
      );
      return;
    }

    if (!formData.lessonId && !formData.unitId && !formData.gradeId) {
      showToast.error("يجب تحديد درس أو وحدة على الأقل");
      return;
    }

    const submitData = {
      ...formData,
      mode: "GOOGLE_FORM" as const,
      lessonId: formData.lessonId || null,
      unitId: formData.unitId || null,
      gradeId: formData.gradeId || null,
      customTitle:
        formData.categoryType === "OTHER" ? formData.customTitle : null,
      publishAt: formData.publishAt
        ? egyptWallClockDateToUTC(formData.publishAt)?.toISOString() ?? null
        : null,
    };

    try {
      const url = editingQuiz
        ? `/api/quizzes/${editingQuiz.id}`
        : "/api/quizzes";
      const method = editingQuiz ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submitData),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "حدث خطأ");
      }

      showToast.success(
        editingQuiz ? "تم تحديث الاختبار بنجاح" : "تم إنشاء الاختبار بنجاح",
      );
      setShowForm(false);
      resetForm();
      void fetchData();
    } catch (error: unknown) {
      showToast.error(
        error instanceof Error ? error.message : "حدث خطأ أثناء حفظ الاختبار",
      );
    }
  };

  const handleEdit = async (quiz: AdminQuizItem) => {
    setEditingQuiz(quiz);

    if (quiz.lessonId && quiz.lesson) {
      const gradeId = quiz.lesson.unit.gradeId;
      const unitId = quiz.lesson.unitId;

      setSelectedGrade(gradeId);
      const unitsRes = await fetch(`/api/units?gradeId=${gradeId}`);
      const unitsData = await unitsRes.json();
      setUnits(unitsData);

      setSelectedUnit(unitId);
      const lessonsRes = await fetch(`/api/lessons?unitId=${unitId}`);
      const lessonsData = await lessonsRes.json();
      setLessons(lessonsData);
    } else if (quiz.unitId && quiz.unit) {
      const gradeId = quiz.unit.gradeId;
      const unitId = quiz.unitId;

      setSelectedGrade(gradeId);
      const unitsRes = await fetch(`/api/units?gradeId=${gradeId}`);
      const unitsData = await unitsRes.json();
      setUnits(unitsData);

      setSelectedUnit(unitId);
      const lessonsRes = await fetch(`/api/lessons?unitId=${unitId}`);
      const lessonsData = await lessonsRes.json();
      setLessons(lessonsData);
    } else if (quiz.gradeId && quiz.grade) {
      setSelectedGrade(quiz.gradeId);
      const unitsRes = await fetch(`/api/units?gradeId=${quiz.gradeId}`);
      const unitsData = await unitsRes.json();
      setUnits(unitsData);
    }

    setFormData({
      title: quiz.title,
      description: quiz.description || "",
      googleFormUrl: quiz.googleFormUrl || "",
      lessonId: quiz.lessonId || "",
      unitId: quiz.unitId || "",
      gradeId: quiz.gradeId || "",
      categoryType: quiz.categoryType,
      customTitle: quiz.customTitle || "",
      duration: quiz.duration ?? null,
      order: quiz.order,
      publishAt: quiz.publishAt ? toEgyptTime(quiz.publishAt) : null,
      status: quiz.status,
      isVisible: quiz.isVisible,
    });
    setShowForm(true);
  };

  const handleDelete = async () => {
    if (!deleteConfirm.id || isDeleting) return;
    setIsDeleting(true);

    try {
      const res = await fetch(`/api/quizzes/${deleteConfirm.id}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("فشل الحذف");

      showToast.success("تم حذف الاختبار بنجاح");
      setDeleteConfirm({ show: false, id: null });
      void fetchData();
    } catch {
      showToast.error("حدث خطأ أثناء حذف الاختبار");
    } finally {
      setIsDeleting(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(
      () => {
        showToast.success("تم نسخ رابط الاختبار بنجاح!");
      },
      () => {
        showToast.error("فشل نسخ الرابط");
      },
    );
  };

  const handleShare = (quizId: string) => {
    const url = `${window.location.origin}/quizzes/${quizId}`;

    if (navigator.share) {
      navigator
        .share({
          title: "اختبار",
          text: "شارك هذا الاختبار مع الطلاب",
          url,
        })
        .catch(() => {
          copyToClipboard(url);
        });
    } else {
      copyToClipboard(url);
    }
  };

  const handleCopyLink = (quizId: string) => {
    const url = `${window.location.origin}/quizzes/${quizId}`;
    copyToClipboard(url);
  };

  const handleTogglePublish = async (quiz: {
    id: string;
    status: string;
    isVisible: boolean;
  }) => {
    const isPublished = quiz.status === "PUBLISHED" && quiz.isVisible;
    try {
      const res = await fetch(`/api/quizzes/${quiz.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isPublished
            ? { status: "DRAFT", publishAt: null }
            : { status: "PUBLISHED", isVisible: true, publishAt: null },
        ),
      });
      if (!res.ok) throw new Error();
      showToast.success(
        isPublished
          ? "تم إيقاف نشر الاختبار وتحويله لمسودة"
          : "تم نشر الاختبار بنجاح وهو متاح الآن للطلاب!",
      );
      void fetchData();
    } catch {
      showToast.error("حدث خطأ أثناء تحديث حالة النشر");
    }
  };

  const getGradeCount = (gradeId: string) =>
    quizzes.filter((q) => getQuizGradeId(q) === gradeId).length;

  const pendingQuizzesCount = useMemo(
    () =>
      quizzes.filter((q) => {
        if (filterGradeId && getQuizGradeId(q) !== filterGradeId) return false;
        return (q.pendingReviewCount ?? 0) > 0;
      }).length,
    [quizzes, filterGradeId],
  );

  const filteredQuizzes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quizzes
      .filter((quiz) => {
        if (filterGradeId && getQuizGradeId(quiz) !== filterGradeId) {
          return false;
        }
        if (filterUnitId && getQuizUnitId(quiz) !== filterUnitId) {
          return false;
        }
        if (filterPendingOnly && (quiz.pendingReviewCount ?? 0) === 0) {
          return false;
        }
        const matchesSearch =
          !q ||
          quiz.title.toLowerCase().includes(q) ||
          Boolean(quiz.description?.toLowerCase().includes(q));
        const matchesCategory =
          !filterCategory || quiz.categoryType === filterCategory;
        const matchesStatus = !filterStatus || quiz.status === filterStatus;
        const matchesMode =
          !filterMode || (quiz.mode || "GOOGLE_FORM") === filterMode;

        return (
          matchesSearch && matchesCategory && matchesStatus && matchesMode
        );
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt ?? 0).getTime() -
          new Date(a.createdAt ?? 0).getTime(),
      );
  }, [
    quizzes,
    filterGradeId,
    filterUnitId,
    filterPendingOnly,
    searchQuery,
    filterCategory,
    filterStatus,
    filterMode,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredQuizzes.length / itemsPerPage),
  );
  const safePage = Math.min(currentPage, totalPages);
  const paginatedQuizzes = filteredQuizzes.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage,
  );

  return {
    quizzes,
    grades,
    units,
    lessons,
    filterGradeUnits,
    isLoading,
    isDeleting,
    showForm,
    setShowForm,
    editingQuiz,
    deleteConfirm,
    setDeleteConfirm,
    formData,
    setFormData,
    selectedGrade,
    selectedUnit,
    filterGradeId,
    setFilterGradeId,
    filterUnitId,
    setFilterUnitId,
    filterPendingOnly,
    setFilterPendingOnly,
    pendingQuizzesCount,
    currentPage: safePage,
    setCurrentPage,
    searchQuery,
    setSearchQuery,
    filterCategory,
    setFilterCategory,
    filterStatus,
    setFilterStatus,
    filterMode,
    setFilterMode,
    handleGradeChange,
    handleUnitChange,
    resetForm,
    handleSubmit,
    handleEdit,
    handleDelete,
    handleShare,
    handleCopyLink,
    handleTogglePublish,
    getGradeCount,
    filteredQuizzes,
    totalPages,
    paginatedQuizzes,
  };
}
