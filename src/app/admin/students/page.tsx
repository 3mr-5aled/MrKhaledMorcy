"use client";

import ImageEditor from "@/components/admin/ImageEditor";
import PageHeader from "@/components/admin/PageHeader";
import StudentForm from "@/components/admin/students/StudentForm";
import { useStudents, Student, Grade, emptyForm } from "@/hooks/useStudents";
import { Pencil, Trash2, Plus, AlertTriangle } from "lucide-react";

function StudentItem({
  student,
  isSelected,
  onSelect,
  onEdit,
  onDelete,
}: {
  student: Student;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onEdit: (student: Student) => void;
  onDelete: (id: string) => void;
}) {
  const getPositionBadge = (position: string) => {
    if (position === "FIRST")
      return (
        <span className="inline-flex items-center rounded-full bg-yellow-500 px-2 py-1 text-xs font-bold text-white">
          🥇 الأول
        </span>
      );
    if (position === "SECOND")
      return (
        <span className="inline-flex items-center rounded-full bg-gray-400 px-2 py-1 text-xs font-bold text-white">
          🥈 الثاني
        </span>
      );
    if (position === "THIRD")
      return (
        <span className="inline-flex items-center rounded-full bg-orange-600 px-2 py-1 text-xs font-bold text-white">
          🥉 الثالث
        </span>
      );
    return null;
  };

  return (
    <div
      className={`flex items-center gap-4 rounded-2xl border bg-white p-4 shadow-sm hover:shadow-md transition-all duration-300 ${
        isSelected ? "border-blue-500 ring-2 ring-blue-100" : "border-gray-100"
      }`}
    >
      <input
        type="checkbox"
        checked={isSelected}
        onChange={() => onSelect(student.id)}
        className="h-5 w-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
      />
      {student.image ? (
        <img
          src={student.image}
          alt={student.name}
          className="h-16 w-16 rounded-full object-cover border border-gray-150"
        />
      ) : (
        <div className="h-16 w-16 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white font-bold text-2xl border border-gray-150">
          {student.name.charAt(0)}
        </div>
      )}
      <div className="flex-1">
        <div className="flex items-center gap-2">
          {getPositionBadge(student.position)}
          <h3 className="font-bold text-gray-900">{student.name}</h3>
          {!student.isVisible && (
            <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-600 border border-red-100">
              مخفي
            </span>
          )}
        </div>
        <p className="text-sm text-gray-500 mt-1">
          {student.grade.name} • {student.studentGrade}/{student.testGrade}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={() => onEdit(student)}
          className="text-[#1B9AAA] hover:text-[#06D6A0] transition-colors p-1"
          title="تعديل"
        >
          <Pencil className="h-5 w-5" />
        </button>
        <button
          onClick={() => onDelete(student.id)}
          className="text-[#EF476F] hover:text-red-600 transition-colors p-1"
          title="حذف"
        >
          <Trash2 className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}

export default function AdminStudentsPage() {
  const {
    students,
    grades,
    loading,
    showModal,
    setShowModal,
    editingStudent,
    setEditingStudent,
    selectedStudents,
    setSelectedStudents,
    deleteConfirm,
    setDeleteConfirm,
    formData,
    setFormData,
    uploadingImage,
    imagePreview,
    setImagePreview,
    showImageEditor,
    setShowImageEditor,
    editingImageUrl,
    currentPage,
    currentStudents,
    totalPages,
    handlePageChange,
    handleFileSelect,
    handleImageEditorSave,
    handleSubmit,
    handleDelete,
    handleEdit,
    handleSelectAll,
    handleSelectStudent,
  } = useStudents();

  // Group grades by stage
  const gradesByStage = grades.reduce(
    (acc, grade) => {
      if (!acc[grade.stage]) {
        acc[grade.stage] = [];
      }
      acc[grade.stage].push(grade);
      return acc;
    },
    {} as Record<string, Grade[]>,
  );

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-lg">جاري التحميل...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="لوحة الشرف"
        description="إدارة الطلاب المتميزين"
        action={
          <div className="flex gap-2">
            {selectedStudents.length > 0 && (
              <button
                onClick={() =>
                  setDeleteConfirm({ show: true, ids: selectedStudents })
                }
                className="px-6 py-3 bg-[#EF476F] hover:bg-red-600 text-white rounded-xl font-bold hover:shadow-lg transition-all"
              >
                حذف المحدد ({selectedStudents.length})
              </button>
            )}
            <button
              onClick={() => {
                setEditingStudent(null);
                setFormData(emptyForm);
                setImagePreview("");
                setShowModal(true);
              }}
              className="px-6 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold hover:shadow-lg transition-all flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              <span>إضافة طالب</span>
            </button>
          </div>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100">
          <h3 className="text-sm font-bold text-gray-500">إجمالي الطلاب</h3>
          <p className="text-3xl font-extrabold text-gray-900 mt-1">{students.length}</p>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100">
          <h3 className="text-sm font-bold text-gray-500">الظاهرين</h3>
          <p className="text-3xl font-extrabold text-green-600 mt-1">
            {students.filter((s) => s.isVisible).length}
          </p>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100">
          <h3 className="text-sm font-bold text-gray-500">المخفيين</h3>
          <p className="text-3xl font-extrabold text-red-600 mt-1">
            {students.filter((s) => !s.isVisible).length}
          </p>
        </div>
      </div>

      {/* Bulk Actions */}
      <div className="rounded-2xl bg-white p-4 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={selectedStudents.length === students.length && students.length > 0}
              onChange={handleSelectAll}
              className="h-5 w-5 rounded border-gray-300 text-blue-500 focus:ring-blue-500 cursor-pointer"
            />
            <span className="text-sm font-bold text-gray-700">
              تحديد الكل ({students.length})
            </span>
          </label>
        </div>
      </div>

      {/* Students List */}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-gray-100">
        <h2 className="mb-4 text-xl font-bold text-gray-900">
          الطلاب ({students.length})
        </h2>
        {students.length === 0 ? (
          <p className="py-8 text-center text-gray-500 font-medium">لا يوجد طلاب بعد</p>
        ) : (
          <>
            <div className="space-y-3">
              {currentStudents.map((student) => (
                <StudentItem
                  key={student.id}
                  student={student}
                  isSelected={selectedStudents.includes(student.id)}
                  onSelect={handleSelectStudent}
                  onEdit={handleEdit}
                  onDelete={(id) => setDeleteConfirm({ show: true, ids: [id] })}
                />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-6 flex justify-center items-center gap-2">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="px-4 py-2 border border-gray-200 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors text-sm font-semibold"
                >
                  السابق
                </button>

                <div className="flex gap-1.5">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                    (page) => (
                      <button
                        key={page}
                        onClick={() => handlePageChange(page)}
                        className={`w-9 h-9 rounded-lg font-bold text-sm transition-all ${
                          currentPage === page
                            ? "bg-blue-500 text-white shadow-sm"
                            : "bg-white border border-gray-300 text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        {page}
                      </button>
                    ),
                  )}
                </div>

                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="px-4 py-2 border border-gray-200 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors text-sm font-semibold"
                >
                  التالي
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <StudentForm
          formData={formData}
          setFormData={setFormData}
          gradesByStage={gradesByStage}
          editingStudent={editingStudent}
          onSubmit={handleSubmit}
          onClose={() => {
            setShowModal(false);
            setEditingStudent(null);
            setImagePreview("");
          }}
          imagePreview={imagePreview}
          uploadingImage={uploadingImage}
          handleFileSelect={handleFileSelect}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm.show && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setDeleteConfirm({ show: false, ids: [] })}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="w-16 h-16 rounded-full bg-[#EF476F]/10 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-[#EF476F]" />
            </div>
            <h2 className="mb-2 text-xl font-bold text-gray-900 text-center">
              تأكيد الحذف
            </h2>
            <p className="mb-6 text-gray-600 text-center">
              هل أنت متأكد من حذف {deleteConfirm.ids.length} طالب؟ لا يمكن
              التراجع عن هذا الإجراء.
            </p>
            <div className="flex gap-4">
              <button
                onClick={() => setDeleteConfirm({ show: false, ids: [] })}
                className="flex-1 px-6 py-3 border-2 border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-50 transition-all"
              >
                إلغاء
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm.ids)}
                className="flex-1 px-6 py-3 bg-[#EF476F] text-white rounded-xl font-bold hover:bg-red-600 transition-all"
              >
                حذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Editor Modal */}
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
