"use client";

import ConfirmDeleteDialog from "@/components/admin/ConfirmDeleteDialog";
import ImageEditor from "@/components/admin/ImageEditor";
import PageHeader from "@/components/admin/PageHeader";
import {
  GradeNavigationRail,
  MasterDetailLayout,
} from "@/components/admin/navigation";
import StudentForm from "@/components/admin/students/StudentForm";
import { StudentRowCard } from "@/components/admin/students/StudentRowCard";
import { usePinnedGrades } from "@/hooks/usePinnedGrades";
import { useStudents } from "@/hooks/useStudents";
import { ArrowRight, Pin, Plus, Search, Trash2, Trophy, Users } from "lucide-react";

export default function AdminStudentsPage() {
  const {
    students,
    grades,
    loading,
    showModal,
    editingStudent,
    selectedStudents,
    deleteConfirm,
    setDeleteConfirm,
    isSaving,
    isDeleting,
    togglingId,
    selectedGradeId,
    setSelectedGradeId,
    selectedGrade,
    searchQuery,
    setSearchQuery,
    visibilityFilter,
    setVisibilityFilter,
    setCurrentPage,
    totalPages,
    safePage,
    filteredStudents,
    paginatedStudents,
    filteredIds,
    allFilteredSelected,
    visibleCount,
    hiddenCount,
    singleDeleteTarget,
    getGradeCount,
    formData,
    setFormData,
    uploadingImage,
    imagePreview,
    showImageEditor,
    setShowImageEditor,
    editingImageUrl,
    openCreateModal,
    closeModal,
    handleFileSelect,
    handleImageEditorSave,
    handleClearImage,
    handleSubmit,
    handleToggleVisibility,
    handleDelete,
    handleEdit,
    handleSelectStudent,
    toggleSelectGroup,
  } = useStudents();

  const { pinnedIds, isPinned, togglePin } = usePinnedGrades();

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex justify-between items-center">
          <div className="space-y-2">
            <div className="h-8 bg-gray-200 rounded-xl w-40" />
            <div className="h-4 bg-gray-200 rounded-xl w-64" />
          </div>
          <div className="h-12 bg-gray-200 rounded-xl w-36" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 h-96 bg-white rounded-3xl border border-gray-100" />
          <div className="lg:col-span-8 h-96 bg-white rounded-3xl border border-gray-100" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="المتصدرين"
        description="اختر الصف من القائمة الجانبية لإدارة المتصدرين وترتيب الأوائل والتحكم في ظهورهم"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {selectedStudents.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setDeleteConfirm({ show: true, ids: selectedStudents })
                }
                className="px-4 py-3 bg-[#EF476F] hover:bg-red-600 text-white rounded-xl text-sm font-bold hover:shadow-lg transition-all inline-flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                <span>حذف المحدد ({selectedStudents.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openCreateModal(selectedGradeId)}
              className="px-5 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold hover:shadow-lg transition-all inline-flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              <span>
                {selectedGrade
                  ? `إضافة لـ ${selectedGrade.name}`
                  : "إضافة طالب"}
              </span>
            </button>
          </div>
        }
      />

      <MasterDetailLayout
        activeScopeLabel={selectedGrade?.name || "جميع المراحل"}
        rail={
          <GradeNavigationRail
            grades={grades}
            selectedGradeId={selectedGradeId}
            onSelectGrade={setSelectedGradeId}
            getCount={getGradeCount}
            totalCount={students.length}
            pinnedIds={pinnedIds}
            onTogglePin={togglePin}
          />
        }
      >
        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-5">
          {/* Panel Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
            <div className="flex items-center gap-3 min-w-0">
              {selectedGrade && (
                <button
                  type="button"
                  onClick={() => setSelectedGradeId("")}
                  className="p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 flex-shrink-0 transition-colors"
                  title="عرض كل المراحل"
                  aria-label="العودة لكل المراحل"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <span
                className="w-11 h-11 rounded-2xl text-white flex items-center justify-center shadow-xs flex-shrink-0"
                style={{
                  backgroundColor: selectedGrade?.color || "#1B9AAA",
                }}
              >
                <Trophy className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-extrabold text-[#1A1A1A] truncate">
                  {selectedGrade ? selectedGrade.name : "كل المتصدرين"}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  {visibleCount} ظاهر • {hiddenCount} مخفي
                </p>
              </div>
            </div>

            {selectedGrade && (
              <button
                type="button"
                onClick={() => togglePin(selectedGrade.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border inline-flex items-center gap-1.5 transition-colors ${
                  isPinned(selectedGrade.id)
                    ? "bg-[#FFC43D]/25 text-amber-900 border-[#FFC43D]/50 hover:bg-[#FFC43D]/40"
                    : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                }`}
              >
                <Pin
                  className={`w-3.5 h-3.5 ${
                    isPinned(selectedGrade.id) ? "fill-current" : ""
                  }`}
                />
                <span>
                  {isPinned(selectedGrade.id) ? "مثبتة بالأعلى" : "تثبيت الصف"}
                </span>
              </button>
            )}
          </div>

          {/* Search + Visibility Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم الطالب..."
                className="w-full pr-10 pl-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] outline-none"
              />
            </div>

            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl flex-shrink-0">
              {(
                [
                  ["ALL", "الكل"],
                  ["VISIBLE", "ظاهر"],
                  ["HIDDEN", "مخفي"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setVisibilityFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                    visibilityFilter === key
                      ? "bg-white text-[#1B9AAA] shadow-2xs"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Select All Bar */}
          {filteredStudents.length > 0 && (
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-gray-50 border border-gray-100">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allFilteredSelected}
                  onChange={() => toggleSelectGroup(filteredIds)}
                  className="w-4 h-4 rounded accent-[#1B9AAA] cursor-pointer"
                />
                <span className="text-xs font-extrabold text-gray-700">
                  تحديد الكل ({filteredStudents.length})
                </span>
              </label>
              {selectedStudents.length > 0 && (
                <span className="text-xs font-bold text-[#1B9AAA]">
                  تم تحديد {selectedStudents.length}
                </span>
              )}
            </div>
          )}

          {/* Students List */}
          {paginatedStudents.length === 0 ? (
            <div className="py-12 text-center space-y-2 rounded-2xl bg-gray-50/80 border border-dashed border-gray-200">
              <Users className="w-9 h-9 text-gray-300 mx-auto" />
              <p className="text-sm font-bold text-gray-500">
                {searchQuery || visibilityFilter !== "ALL"
                  ? "لا يوجد طلاب مطابقون للبحث"
                  : selectedGrade
                    ? `لا يوجد متصدرون في ${selectedGrade.name} بعد`
                    : "لا يوجد طلاب مضافون بعد"}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {paginatedStudents.map((student) => (
                <StudentRowCard
                  key={student.id}
                  student={student}
                  checked={selectedStudents.includes(student.id)}
                  isToggling={togglingId === student.id}
                  onSelect={() => handleSelectStudent(student.id)}
                  onEdit={() => handleEdit(student)}
                  onToggleVisibility={() => handleToggleVisibility(student)}
                  onDelete={() =>
                    setDeleteConfirm({ show: true, ids: [student.id] })
                  }
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="pt-4 border-t border-gray-100 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage === 1}
                className="px-3.5 py-2 border border-gray-200 rounded-xl disabled:opacity-40 hover:bg-gray-50 text-xs font-extrabold text-gray-700"
              >
                السابق
              </button>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      className={`w-9 h-9 rounded-xl text-xs font-extrabold transition-all ${
                        safePage === page
                          ? "bg-[#1B9AAA] text-white shadow-xs"
                          : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      {page}
                    </button>
                  ),
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={safePage === totalPages}
                className="px-3.5 py-2 border border-gray-200 rounded-xl disabled:opacity-40 hover:bg-gray-50 text-xs font-extrabold text-gray-700"
              >
                التالي
              </button>
            </div>
          )}
        </section>
      </MasterDetailLayout>

      {showModal && (
        <StudentForm
          formData={formData}
          setFormData={setFormData}
          grades={grades}
          editingStudent={editingStudent}
          isSaving={isSaving}
          onSubmit={handleSubmit}
          onClose={closeModal}
          imagePreview={imagePreview}
          uploadingImage={uploadingImage}
          handleFileSelect={handleFileSelect}
          onClearImage={handleClearImage}
        />
      )}

      {deleteConfirm.show && deleteConfirm.ids.length > 0 && (
        <ConfirmDeleteDialog
          title={
            singleDeleteTarget
              ? "حذف الطالب من المتصدرين؟"
              : `حذف ${deleteConfirm.ids.length} طلاب نهائياً؟`
          }
          description="سيتم حذف الطالب وصورته المرتبطة نهائياً من قائمة المتصدرين ولا يمكن التراجع عن هذا الإجراء."
          details={
            singleDeleteTarget
              ? [
                  { label: "الطالب", value: singleDeleteTarget.name },
                  { label: "الصف", value: singleDeleteTarget.grade.name },
                  {
                    label: "الدرجة",
                    value: `${singleDeleteTarget.studentGrade} / ${singleDeleteTarget.testGrade}`,
                  },
                ]
              : [
                  {
                    label: "العدد المحدد",
                    value: `${deleteConfirm.ids.length} طلاب`,
                  },
                ]
          }
          confirmLabel={singleDeleteTarget ? "احذف الطالب" : "احذف المحدد"}
          isDeleting={isDeleting}
          onConfirm={() => handleDelete(deleteConfirm.ids)}
          onCancel={() => setDeleteConfirm({ show: false, ids: [] })}
        />
      )}

      {showImageEditor && (
        <ImageEditor
          imageUrl={editingImageUrl}
          onSave={handleImageEditorSave}
          onCancel={() => setShowImageEditor(false)}
        />
      )}
    </div>
  );
}
