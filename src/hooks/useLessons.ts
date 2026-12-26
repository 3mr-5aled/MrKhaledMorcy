"use client";

import { useCrudPage } from "@/hooks/useCrudPage";
import {
  selectPinnedGrades,
  usePinnedGrades,
} from "@/hooks/usePinnedGrades";
import { groupGradesByStage } from "@/lib/stageGrouping";
import showToast from "@/lib/toast";
import type { Grade, Lesson, Unit } from "@/types/entities";
import type { DragEndEvent } from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { useCallback, useEffect, useMemo, useState } from "react";

export function useLessons(initialGradeId = "", initialUnitId = "") {
  const {
    items: lessons,
    setItems: setLessons,
    isLoading: loading,
    showForm: showModal,
    editingItem: editingLesson,
    deleteConfirm,
    formData,
    setFormData,
    setShowForm: setShowModal,
    setEditingItem: setEditingLesson,
    setDeleteConfirm,
    fetchItems: fetchLessons,
    handleDelete,
    openCreateForm,
    closeForm,
  } = useCrudPage<Lesson, { name: string; gradeId: string; unitId: string }>({
    apiPath: "/api/lessons",
    defaultFormData: { name: "", gradeId: "", unitId: "" },
    entityLabel: "الدرس",
  });

  const { pinnedIds, isPinned, togglePin } = usePinnedGrades();
  const [units, setUnits] = useState<Unit[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [selectedGradeId, setSelectedGradeId] =
    useState<string>(initialGradeId);
  const [targetUnitId, setTargetUnitId] = useState<string>(initialUnitId);
  const [quickLessonName, setQuickLessonName] = useState("");
  const [isQuickAdding, setIsQuickAdding] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Per-unit collapse map (empty = all expanded by default)
  const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>(
    {},
  );
  const [collapsedOverviewStages, setCollapsedOverviewStages] = useState<
    Record<string, boolean>
  >({});

  // Optional inline add input inside a specific unit card
  const [inlineAddUnitId, setInlineAddUnitId] = useState<string | null>(null);
  const [inlineLessonName, setInlineLessonName] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch("/api/units", { signal: controller.signal }).then((r) =>
        r.ok ? r.json() : [],
      ),
      fetch("/api/grades", { signal: controller.signal }).then((r) =>
        r.ok ? r.json() : [],
      ),
    ])
      .then(([unitsData, gradesData]) => {
        if (controller.signal.aborted) return;
        setUnits(Array.isArray(unitsData) ? unitsData : []);
        setGrades(Array.isArray(gradesData) ? gradesData : []);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        showToast.error("حدث خطأ أثناء جلب المراحل والوحدات");
      });
    return () => controller.abort();
  }, []);

  const stageGroups = useMemo(() => groupGradesByStage(grades), [grades]);
  const selectedGrade = useMemo(
    () => grades.find((g) => g.id === selectedGradeId) ?? null,
    [grades, selectedGradeId],
  );
  const pinnedGrades = useMemo(
    () => selectPinnedGrades(grades, pinnedIds),
    [grades, pinnedIds],
  );

  const gradeUnits = useMemo(
    () =>
      selectedGradeId
        ? units
            .filter((u) => u.gradeId === selectedGradeId)
            .sort((a, b) => a.order - b.order)
        : [],
    [units, selectedGradeId],
  );

  const effectiveTargetUnitId = gradeUnits.some((u) => u.id === targetUnitId)
    ? targetUnitId
    : (gradeUnits[0]?.id ?? "");

  const getLessonCountForGrade = useCallback(
    (gradeId: string) => {
      const unitIds = new Set(
        units.filter((u) => u.gradeId === gradeId).map((u) => u.id),
      );
      return lessons.filter((l) => unitIds.has(l.unitId)).length;
    },
    [units, lessons],
  );

  const handleSelectGrade = (gradeId: string) => {
    setSelectedGradeId(gradeId);
    setInlineAddUnitId(null);
    setInlineLessonName("");
    const firstUnit = units
      .filter((u) => u.gradeId === gradeId)
      .sort((a, b) => a.order - b.order)[0];
    setTargetUnitId(firstUnit?.id || "");
  };

  const toggleOverviewStage = (stage: string) => {
    setCollapsedOverviewStages((prev) => ({
      ...prev,
      [stage]: !prev[stage],
    }));
  };

  const toggleUnitCollapsed = (unitId: string) => {
    setCollapsedUnits((prev) => ({ ...prev, [unitId]: !prev[unitId] }));
  };

  const toggleUnitAndSelect = (unitId: string) => {
    setTargetUnitId(unitId);
    toggleUnitCollapsed(unitId);
  };

  const toggleInlineAddForUnit = (unitId: string) => {
    setTargetUnitId(unitId);
    setCollapsedUnits((prev) => ({ ...prev, [unitId]: false }));
    setInlineAddUnitId((prev) => (prev === unitId ? null : unitId));
    setInlineLessonName("");
  };

  const allUnitsCollapsed =
    gradeUnits.length > 0 &&
    gradeUnits.every((u) => Boolean(collapsedUnits[u.id]));

  const toggleAllUnits = () => {
    if (allUnitsCollapsed) {
      setCollapsedUnits({});
    } else {
      const next: Record<string, boolean> = {};
      for (const u of gradeUnits) next[u.id] = true;
      setCollapsedUnits(next);
    }
  };

  const handleDragEnd = async (event: DragEndEvent, unitId: string) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !unitId) return;

    const unitLessons = lessons
      .filter((l) => l.unitId === unitId)
      .sort((a, b) => a.order - b.order);
    const oldIndex = unitLessons.findIndex((l) => l.id === active.id);
    const newIndex = unitLessons.findIndex((l) => l.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const newOrder = arrayMove(unitLessons, oldIndex, newIndex).map(
      (lesson, index) => ({ ...lesson, order: index }),
    );

    setLessons((prev) => {
      const otherLessons = prev.filter((l) => l.unitId !== unitId);
      return [...otherLessons, ...newOrder];
    });

    try {
      const persistOrder = async () => {
        const responses = await Promise.all(
          newOrder.map((lesson, index) =>
            fetch(`/api/lessons/${lesson.id}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ order: index }),
            }),
          ),
        );
        if (responses.some((res) => !res.ok)) {
          throw new Error("Failed to update lesson order");
        }
      };

      await showToast.promise(persistOrder(), {
        loading: "جاري تحديث الترتيب...",
        success: "تم تحديث الترتيب بنجاح",
        error: "فشل تحديث الترتيب",
      });

      fetchLessons();
    } catch {
      fetchLessons();
    }
  };

  const createLessonInUnit = async (name: string, unitId: string) => {
    const unitLessons = lessons.filter((l) => l.unitId === unitId);
    const maxOrder =
      unitLessons.length > 0
        ? Math.max(...unitLessons.map((l) => l.order))
        : -1;

    const response = await fetch("/api/lessons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        unitId,
        order: maxOrder + 1,
      }),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error || "حدث خطأ أثناء إضافة الدرس");
    }
    return payload;
  };

  const handleTopQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveTargetUnitId || !quickLessonName.trim() || isQuickAdding) {
      return;
    }

    setIsQuickAdding(true);
    try {
      await createLessonInUnit(quickLessonName, effectiveTargetUnitId);
      setQuickLessonName("");
      setCollapsedUnits((prev) => ({
        ...prev,
        [effectiveTargetUnitId]: false,
      }));
      showToast.success("تم إضافة الدرس بنجاح");
      fetchLessons();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    } finally {
      setIsQuickAdding(false);
    }
  };

  const handleInlineUnitQuickAdd = async (
    e: React.FormEvent,
    unitId: string,
  ) => {
    e.preventDefault();
    if (!inlineLessonName.trim() || isQuickAdding) return;

    setIsQuickAdding(true);
    try {
      await createLessonInUnit(inlineLessonName, unitId);
      setInlineLessonName("");
      setCollapsedUnits((prev) => ({ ...prev, [unitId]: false }));
      showToast.success("تم إضافة الدرس بنجاح");
      fetchLessons();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    } finally {
      setIsQuickAdding(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.unitId) {
      showToast.error("يرجى ملء جميع الحقول");
      return;
    }

    try {
      if (editingLesson) {
        const response = await fetch(`/api/lessons/${editingLesson.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formData.name.trim(),
            unitId: formData.unitId,
            order: editingLesson.order,
          }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(payload.error || "حدث خطأ أثناء تحديث الدرس");
        }
        showToast.success("تم تحديث الدرس");
      } else {
        await createLessonInUnit(formData.name, formData.unitId);
        showToast.success("تم إضافة الدرس");
      }

      closeForm();
      fetchLessons();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    }
  };

  const handleEdit = (lesson: Lesson) => {
    setEditingLesson(lesson);
    const gradeId =
      lesson.unit?.gradeId ||
      units.find((u) => u.id === lesson.unitId)?.gradeId ||
      "";
    setFormData({
      name: lesson.name,
      gradeId,
      unitId: lesson.unitId,
    });
    setShowModal(true);
  };

  const handleOpenCreateModal = () => {
    openCreateForm();
    if (selectedGradeId) {
      setFormData({
        name: "",
        gradeId: selectedGradeId,
        unitId: effectiveTargetUnitId,
      });
    }
  };

  const confirmDelete = async () => {
    if (!deleteConfirm.id || isDeleting) return;
    setIsDeleting(true);
    try {
      await handleDelete(deleteConfirm.id);
    } finally {
      setIsDeleting(false);
    }
  };

  const lessonToDelete = deleteConfirm.id
    ? lessons.find((l) => l.id === deleteConfirm.id) ?? null
    : null;

  return {
    lessons,
    units,
    grades,
    stageGroups,
    pinnedIds,
    pinnedGrades,
    isPinned,
    togglePin,
    loading,
    showModal,
    editingLesson,
    deleteConfirm,
    setDeleteConfirm,
    formData,
    setFormData,
    selectedGradeId,
    selectedGrade,
    gradeUnits,
    effectiveTargetUnitId,
    setTargetUnitId,
    quickLessonName,
    setQuickLessonName,
    isQuickAdding,
    isDeleting,
    collapsedUnits,
    allUnitsCollapsed,
    collapsedOverviewStages,
    inlineAddUnitId,
    setInlineAddUnitId,
    inlineLessonName,
    setInlineLessonName,
    getLessonCountForGrade,
    handleSelectGrade,
    toggleOverviewStage,
    toggleUnitCollapsed,
    toggleUnitAndSelect,
    toggleInlineAddForUnit,
    toggleAllUnits,
    handleDragEnd,
    handleTopQuickAdd,
    handleInlineUnitQuickAdd,
    handleSubmit,
    handleEdit,
    handleOpenCreateModal,
    confirmDelete,
    lessonToDelete,
    closeForm,
  };
}
