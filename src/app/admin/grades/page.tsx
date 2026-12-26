"use client";

import PageHeader from "@/components/admin/PageHeader";
import {
  GradeFormModal,
  type GradeFormData,
} from "@/components/admin/grades/GradeFormModal";
import ConfirmDeleteDialog from "@/components/admin/participants/ConfirmDeleteDialog";
import { useCrudPage } from "@/hooks/useCrudPage";
import { groupGradesByStage } from "@/lib/stageGrouping";
import showToast from "@/lib/toast";
import type { Grade } from "@/types/entities";
import {
  ChevronDown,
  ClipboardList,
  FileText,
  GraduationCap,
  Layers,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";

const DEFAULT_FORM: GradeFormData = {
  name: "",
  stage: "المرحلة الإعدادية",
  color: "#1B9AAA",
  order: 0,
};

export default function AdminGradesPage() {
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

  // Track collapsed stages (empty set = all stage groups expanded by default)
  const [collapsedStages, setCollapsedStages] = useState<Record<string, boolean>>(
    {},
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const stageGroups = groupGradesByStage(grades);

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
    ? grades.find((g) => g.id === deleteConfirm.id)
    : null;

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex justify-between items-center">
          <div className="space-y-2">
            <div className="h-8 bg-gray-200 rounded-xl w-52" />
            <div className="h-4 bg-gray-200 rounded-xl w-72" />
          </div>
          <div className="h-12 bg-gray-200 rounded-xl w-40" />
        </div>
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-3xl border border-gray-100 p-6 space-y-4"
          >
            <div className="h-6 bg-gray-200 rounded-lg w-44" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {Array.from({ length: 3 }).map((__, j) => (
                <div key={j} className="h-32 bg-gray-100 rounded-2xl" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="إدارة المراحل الدراسية"
        description="إضافة وإدارة الصفوف الدراسية مجمّعة حسب المرحلة (إعدادي - ثانوي - جامعي)"
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            {stageGroups.length > 1 && (
              <button
                type="button"
                onClick={toggleAllStages}
                className="px-4 py-3 rounded-xl bg-white border border-gray-200 text-gray-700 text-sm font-bold hover:bg-gray-50 transition-colors"
              >
                {allCollapsed ? "فتح كل المراحل" : "طي كل المراحل"}
              </button>
            )}
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all"
            >
              <Plus className="w-5 h-5" />
              <span>إضافة مرحلة جديدة</span>
            </button>
          </div>
        }
      />

      {stageGroups.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-12 text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-[#1B9AAA]/10 text-[#1B9AAA] flex items-center justify-center mx-auto">
            <GraduationCap className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-extrabold text-gray-900">
            لا توجد مراحل دراسية بعد
          </h3>
          <p className="text-sm text-gray-500">
            ابدأ بإضافة أول صف دراسي لتنظيم الوحدات والدروس والإجابات.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {stageGroups.map(({ stage, meta, items }) => {
            const isCollapsed = Boolean(collapsedStages[stage]);
            const totalUnits = items.reduce(
              (sum, g) => sum + (g._count?.units ?? 0),
              0,
            );

            return (
              <section
                key={stage}
                className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden"
              >
                {/* Collapsible Stage Header (Expanded by default) */}
                <button
                  type="button"
                  onClick={() => toggleStage(stage)}
                  aria-expanded={!isCollapsed}
                  className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 hover:bg-gray-50/80 transition-colors text-right"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-xs flex-shrink-0"
                      style={{ backgroundColor: meta.dotColor }}
                    >
                      <GraduationCap className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base sm:text-lg font-extrabold text-[#1A1A1A]">
                          {stage}
                        </h2>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${meta.badgeClass}`}
                        >
                          {items.length} صف
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        إجمالي {totalUnits} وحدة دراسية
                      </p>
                    </div>
                  </div>

                  <span
                    className={`w-9 h-9 rounded-xl bg-gray-100 text-gray-600 flex items-center justify-center transition-transform duration-200 flex-shrink-0 ${
                      isCollapsed ? "" : "rotate-180"
                    }`}
                  >
                    <ChevronDown className="w-5 h-5" />
                  </span>
                </button>

                {/* Collapsible Grades Grid */}
                {!isCollapsed && (
                  <div className="px-5 sm:px-6 pb-6 pt-2 border-t border-gray-100">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-3">
                      {items.map((grade) => {
                        const gradeColor = grade.color || "#1B9AAA";
                        return (
                          <div
                            key={grade.id}
                            onClick={() => handleEdit(grade)}
                            className="group relative bg-gray-50/70 hover:bg-white rounded-2xl p-5 border border-gray-200/80 hover:border-[#1B9AAA]/40 hover:shadow-md transition-all cursor-pointer"
                          >
                            <div className="flex items-start justify-between gap-3 mb-4">
                              {/* Circular Color Badge */}
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className="w-12 h-12 rounded-full flex items-center justify-center text-white font-extrabold text-base shadow-sm border-2 border-white ring-1 ring-black/5 flex-shrink-0"
                                  style={{ backgroundColor: gradeColor }}
                                  title={`الترتيب: ${grade.order}`}
                                >
                                  {grade.order}
                                </span>
                                <div className="min-w-0">
                                  <h3 className="text-base font-extrabold text-[#1A1A1A] group-hover:text-[#1B9AAA] transition-colors truncate">
                                    {grade.name}
                                  </h3>
                                  <p className="text-xs text-gray-500 truncate">
                                    {grade.stage}
                                  </p>
                                </div>
                              </div>

                              <div
                                className="flex items-center gap-1.5 flex-shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleEdit(grade)}
                                  className="p-2 rounded-xl bg-[#1B9AAA]/12 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white transition-colors"
                                  title="تعديل المرحلة"
                                  aria-label={`تعديل ${grade.name}`}
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteConfirm({
                                      show: true,
                                      id: grade.id,
                                    })
                                  }
                                  className="p-2 rounded-xl bg-[#EF476F]/12 text-[#EF476F] hover:bg-[#EF476F] hover:text-white transition-colors"
                                  title="حذف المرحلة"
                                  aria-label={`حذف ${grade.name}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {/* Helpful Content Counts */}
                            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-200/70">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-200/80 text-xs font-bold text-gray-700">
                                <Layers className="w-3.5 h-3.5 text-[#1B9AAA]" />
                                {grade._count?.units ?? 0} وحدة
                              </span>
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-200/80 text-xs font-bold text-gray-700">
                                <FileText className="w-3.5 h-3.5 text-[#06D6A0]" />
                                {grade._count?.answers ?? 0} إجابة
                              </span>
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-200/80 text-xs font-bold text-gray-700">
                                <ClipboardList className="w-3.5 h-3.5 text-[#EF476F]" />
                                {grade._count?.quizzes ?? 0} اختبار
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {showForm && (
        <GradeFormModal
          isEditing={Boolean(editingGrade)}
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleSubmit}
          onClose={closeForm}
        />
      )}

      {deleteConfirm.show && gradeToDelete && (
        <ConfirmDeleteDialog
          title="حذف المرحلة الدراسية نهائياً؟"
          description="سيتم حذف هذه المرحلة وجميع الوحدات والدروس والإجابات المرتبطة بها نهائياً ولا يمكن التراجع عن هذا الإجراء."
          details={[
            { label: "المرحلة", value: gradeToDelete.name },
            { label: "المستوى", value: gradeToDelete.stage },
            {
              label: "المحتوى المرتبط",
              value: `${gradeToDelete._count?.units ?? 0} وحدة`,
            },
          ]}
          confirmLabel="احذف المرحلة"
          isDeleting={isDeleting}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteConfirm({ show: false, id: null })}
        />
      )}
    </div>
  );
}
