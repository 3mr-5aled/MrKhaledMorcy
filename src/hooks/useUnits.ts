"use client";

import { useCrudPage } from "@/hooks/useCrudPage";
import {
  selectPinnedGrades,
  usePinnedGrades,
} from "@/hooks/usePinnedGrades";
import { groupGradesByStage } from "@/lib/stageGrouping";
import showToast from "@/lib/toast";
import type { Grade, Unit } from "@/types/entities";
import type { DragEndEvent } from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { useCallback, useEffect, useMemo, useState } from "react";

export function useUnits(initialGradeId = "") {
  const {
    items: units,
    setItems: setUnits,
    isLoading: loading,
    showForm: showModal,
    editingItem: editingUnit,
    deleteConfirm,
    formData,
    setFormData,
    setShowForm: setShowModal,
    setEditingItem: setEditingUnit,
    setDeleteConfirm,
    fetchItems: fetchUnits,
    handleDelete,
    openCreateForm,
    closeForm,
  } = useCrudPage<Unit, { name: string; gradeId: string }>({
    apiPath: "/api/units",
    defaultFormData: { name: "", gradeId: "" },
    entityLabel: "الوحدة",
  });

  const { pinnedIds, isPinned, togglePin } = usePinnedGrades();
  const [grades, setGrades] = useState<Grade[]>([]);
  const [selectedGradeId, setSelectedGradeId] =
    useState<string>(initialGradeId);
  const [quickUnitName, setQuickUnitName] = useState("");
  const [isQuickAdding, setIsQuickAdding] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [collapsedOverviewStages, setCollapsedOverviewStages] = useState<
    Record<string, boolean>
  >({});

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/grades", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data)) {
          setGrades(data);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        showToast.error("حدث خطأ أثناء جلب المراحل الدراسية");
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

  const selectedGradeUnits = useMemo(
    () =>
      selectedGradeId
        ? units
            .filter((u) => u.gradeId === selectedGradeId)
            .sort((a, b) => a.order - b.order)
        : [],
    [units, selectedGradeId],
  );

  const getUnitCountForGrade = useCallback(
    (gradeId: string) => units.filter((u) => u.gradeId === gradeId).length,
    [units],
  );

  const toggleOverviewStage = (stage: string) => {
    setCollapsedOverviewStages((prev) => ({
      ...prev,
      [stage]: !prev[stage],
    }));
  };

  const handleDragEnd = async (event: DragEndEvent, gradeId: string) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !gradeId) return;

    const gradeUnits = units
      .filter((u) => u.gradeId === gradeId)
      .sort((a, b) => a.order - b.order);
    const oldIndex = gradeUnits.findIndex((u) => u.id === active.id);
    const newIndex = gradeUnits.findIndex((u) => u.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const newOrder = arrayMove(gradeUnits, oldIndex, newIndex).map(
      (unit, index) => ({ ...unit, order: index }),
    );

    setUnits((prev) => {
      const otherUnits = prev.filter((u) => u.gradeId !== gradeId);
      return [...otherUnits, ...newOrder];
    });

    try {
      const persistOrder = async () => {
        const responses = await Promise.all(
          newOrder.map((unit, index) =>
            fetch(`/api/units/${unit.id}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ order: index }),
            }),
          ),
        );
        if (responses.some((res) => !res.ok)) {
          throw new Error("Failed to update unit order");
        }
      };

      await showToast.promise(persistOrder(), {
        loading: "جاري تحديث الترتيب...",
        success: "تم تحديث الترتيب بنجاح",
        error: "فشل تحديث الترتيب",
      });

      fetchUnits();
    } catch {
      fetchUnits();
    }
  };

  const createUnitForGrade = async (name: string, gradeId: string) => {
    const gradeUnits = units.filter((u) => u.gradeId === gradeId);
    const maxOrder =
      gradeUnits.length > 0 ? Math.max(...gradeUnits.map((u) => u.order)) : -1;

    const response = await fetch("/api/units", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        gradeId,
        order: maxOrder + 1,
      }),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error || "حدث خطأ أثناء إضافة الوحدة");
    }
    return payload;
  };

  const handleQuickAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGradeId || !quickUnitName.trim() || isQuickAdding) return;

    setIsQuickAdding(true);
    try {
      await createUnitForGrade(quickUnitName, selectedGradeId);
      setQuickUnitName("");
      showToast.success("تم إضافة الوحدة بنجاح");
      fetchUnits();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    } finally {
      setIsQuickAdding(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.gradeId) {
      showToast.error("يرجى ملء جميع الحقول");
      return;
    }

    try {
      if (editingUnit) {
        const response = await fetch(`/api/units/${editingUnit.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formData.name.trim(),
            gradeId: formData.gradeId,
            order: editingUnit.order,
          }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(payload.error || "حدث خطأ أثناء تحديث الوحدة");
        }
        showToast.success("تم تحديث الوحدة");
      } else {
        await createUnitForGrade(formData.name, formData.gradeId);
        showToast.success("تم إضافة الوحدة");
      }

      closeForm();
      fetchUnits();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    }
  };

  const handleEdit = (unit: Unit) => {
    setEditingUnit(unit);
    setFormData({
      name: unit.name,
      gradeId: unit.gradeId,
    });
    setShowModal(true);
  };

  const handleOpenCreateModal = () => {
    openCreateForm();
    if (selectedGradeId) {
      setFormData({ name: "", gradeId: selectedGradeId });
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

  const unitToDelete = deleteConfirm.id
    ? units.find((u) => u.id === deleteConfirm.id) ?? null
    : null;

  return {
    units,
    grades,
    stageGroups,
    pinnedIds,
    pinnedGrades,
    isPinned,
    togglePin,
    loading,
    showModal,
    editingUnit,
    deleteConfirm,
    setDeleteConfirm,
    formData,
    setFormData,
    selectedGradeId,
    setSelectedGradeId,
    selectedGrade,
    selectedGradeUnits,
    quickUnitName,
    setQuickUnitName,
    isQuickAdding,
    isDeleting,
    collapsedOverviewStages,
    toggleOverviewStage,
    getUnitCountForGrade,
    handleDragEnd,
    handleQuickAddUnit,
    handleSubmit,
    handleEdit,
    handleOpenCreateModal,
    confirmDelete,
    unitToDelete,
    closeForm,
  };
}
