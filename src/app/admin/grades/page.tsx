"use client";

import ConfirmDeleteDialog from "@/components/admin/ConfirmDeleteDialog";
import PageHeader from "@/components/admin/PageHeader";
import { GradeFormModal } from "@/components/admin/grades/GradeFormModal";
import { GradeStageSection } from "@/components/admin/grades/GradeStageSection";
import { useGrades } from "@/hooks/useGrades";
import { GraduationCap, Plus } from "lucide-react";

export default function AdminGradesPage() {
  const {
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
  } = useGrades();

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
          {stageGroups.map(({ stage, meta, items }) => (
            <GradeStageSection
              key={stage}
              stage={stage}
              meta={meta}
              grades={items}
              isCollapsed={Boolean(collapsedStages[stage])}
              onToggleCollapse={() => toggleStage(stage)}
              onEdit={handleEdit}
              onRequestDelete={(id) => setDeleteConfirm({ show: true, id })}
            />
          ))}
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
