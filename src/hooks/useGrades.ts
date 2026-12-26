"use client";

import type { GradeFormData } from "@/components/admin/grades/GradeFormModal";
import { useCrudPage } from "@/hooks/useCrudPage";
import { groupGradesByStage } from "@/lib/stageGrouping";
import showToast from "@/lib/toast";
import type { Grade } from "@/types/entities";
import { useMemo, useState } from "react";

const DEFAULT_FORM: GradeFormData = {
  name: "",
  stage: "المرحلة الإعدادية",
  color: "#1B9AAA",
  order: 0,
};

export function useGrades() {
  const {
    items: grades,
    isLoading,
    showForm,
    editingItem: editingGrade,
    deleteConfirm,
    formData,
    setFormData,
    setShowForm,
    setEditingItem,
    setDeleteConfirm,
    fetchItems: fetchGrades,
    handleDelete,
    openCreateForm,
    closeForm,
  } = useCrudPage<Grade, GradeFormData>({
    apiPath: "/api/grades",
    defaultFormData: DEFAULT_FORM,
    entityLabel: "المرحلة",
  });

  // Track collapsed stages (empty map = all stage groups expanded by default)
  const [collapsedStages, setCollapsedStages] = useState<
    Record<string, boolean>
  >({});
  const [isDeleting, setIsDeleting] = useState(false);

  const stageGroups = useMemo(() => groupGradesByStage(grades), [grades]);

  const toggleStage = (stage: string) => {
    setCollapsedStages((prev) => ({ ...prev, [stage]: !prev[stage] }));
  };

  const allCollapsed =
    stageGroups.length > 0 &&
    stageGroups.every((g) => Boolean(collapsedStages[g.stage]));

  const toggleAllStages = () => {
    if (allCollapsed) {
      setCollapsedStages({});
    } else {
      const next: Record<string, boolean> = {};
      for (const g of stageGroups) next[g.stage] = true;
      setCollapsedStages(next);
    }
  };

  const handleEdit = (grade: Grade) => {
    setEditingItem(grade);
    setFormData({
      name: grade.name,
      stage: grade.stage,
      color: grade.color || "#1B9AAA",
      order: grade.order,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.stage) {
      showToast.error("يرجى اختيار المستوى الدراسي");
      return;
    }

    try {
      const method = editingGrade ? "PUT" : "POST";
      const url = editingGrade
        ? `/api/grades/${editingGrade.id}`
        : "/api/grades";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!res.ok) throw new Error();

      showToast.success(editingGrade ? "تم تحديث المرحلة" : "تم إضافة المرحلة");
      closeForm();
      fetchGrades();
    } catch {
      showToast.error("حدث خطأ أثناء حفظ المرحلة");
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

  const gradeToDelete = deleteConfirm.id
    ? grades.find((g) => g.id === deleteConfirm.id) ?? null
    : null;

  return {
    grades,
    stageGroups,
    isLoading,
    showForm,
    editingGrade,
    deleteConfirm,
    setDeleteConfirm,
    formData,
    setFormData,
    collapsedStages,
    allCollapsed,
    isDeleting,
    gradeToDelete,
    toggleStage,
    toggleAllStages,
    handleEdit,
    handleSubmit,
    confirmDelete,
    openCreateForm,
    closeForm,
  };
}
