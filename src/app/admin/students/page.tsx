"use client";

import ImageEditor from "@/components/admin/ImageEditor";
import PageHeader from "@/components/admin/PageHeader";
import StudentForm from "@/components/admin/students/StudentForm";
import { useStudents, Student, Grade, emptyForm } from "@/hooks/useStudents";
import { Pencil, Trash2, Plus } from "lucide-react";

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
      className={`flex items-center gap-4 rounded-lg border bg-white p-4 shadow-sm ${
        isSelected ? "border-blue-500 ring-2 ring-blue-200" : "border-gray-200"
      }`}
    >
      <input
        type="checkbox"
        checked={isSelected}
        onChange={() => onSelect(student.id)}
        className="h-5 w-5 rounded border-gray-300"
      />
      {student.image ? (
        <img
          src={student.image}
          alt={student.name}
          className="h-16 w-16 rounded-full object-cover"
        />
      ) : (
        <div className="h-16 w-16 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white font-bold text-2xl">
          {student.name.charAt(0)}
        </div>
      )}
      <div className="flex-1">
        <div className="flex items-center gap-2">
          {getPositionBadge(student.position)}
          <h3 className="font-medium text-gray-900">{student.name}</h3>
          {!student.isVisible && (
            <span className="rounded bg-red-100 px-2 py-1 text-xs text-red-800">
              مخفي
            </span>
          )}
        </div>
        <p className="text-sm text-gray-500">
          {student.grade.name} • {student.studentGrade}/{student.testGrade}
        </p>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => onEdit(student)}
          className="rounded bg-blue-500 p-2 text-white hover:bg-blue-600 transition-colors"
          title="تعديل"
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          onClick={() => onDelete(student.id)}
          className="rounded bg-red-500 p-2 text-white hover:bg-red-600 transition-colors"
          title="حذف"
        >
          <Trash2 className="h-4 w-4" />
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
                className="rounded-lg bg-red-500 px-4 py-2 text-white hover:bg-red-600 font-medium transition-all"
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
              className="rounded-lg bg-blue-500 px-4 py-2 text-white hover:bg-blue-600 font-medium transition-all flex items-center gap-1"
            >
              <Plus className="w-5 h-5" />
              <span>إضافة طالب</span>
            </button>
          </div>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-lg bg-white p-4 shadow">
          <h3 className="text-sm font-medium text-gray-500">إجمالي الطلاب</h3>
          <p className="text-2xl font-bold text-gray-900">{students.length}</p>
        </div>
        <div className="rounded-lg bg-white p-4 shadow">
          <h3 className="text-sm font-medium text-gray-500">الظاهرين</h3>
          <p className="text-2xl font-bold text-green-600">
            {students.filter((s) => s.isVisible).length}
          </p>
        </div>
        <div className="rounded-lg bg-white p-4 shadow">
          <h3 className="text-sm font-medium text-gray-500">المخفيين</h3>
          <p className="text-2xl font-bold text-red-600">
            {students.filter((s) => !s.isVisible).length}
          </p>
        </div>
      </div>

      {/* Bulk Actions */}
      <div className="rounded-lg bg-white p-4 shadow">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={selectedStudents.length === students.length && students.length > 0}
              onChange={handleSelectAll}
              className="h-5 w-5 rounded border-gray-300 text-blue-500 focus:ring-blue-500"
            />
            <span className="text-sm font-medium text-gray-700">
              تحديد الكل ({students.length})
            </span>
          </label>
        </div>
      </div>

      {/* Students List */}
      <div className="rounded-lg bg-white p-4 shadow">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">
          الطلاب ({students.length})
        </h2>
        {students.length === 0 ? (
          <p className="py-8 text-center text-gray-500">لا يوجد طلاب بعد</p>
        ) : (
          <>
            <div className="space-y-2">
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
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    currentPage === 1
                      ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                      : "bg-white border border-gray-300 text-gray-700 hover:bg-blue-500 hover:text-white hover:border-blue-500"
                  }`}
                >
                  السابق
                </button>

                <div className="flex gap-2">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                    (page) => (
                      <button
                        key={page}
                        onClick={() => handlePageChange(page)}
                        className={`w-10 h-10 rounded-lg font-medium transition-all ${
                          currentPage === page
                            ? "bg-blue-500 text-white shadow-md"
                            : "bg-white border border-gray-300 text-gray-700 hover:bg-gray-100"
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
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    currentPage === totalPages
                      ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                      : "bg-white border border-gray-300 text-gray-700 hover:bg-blue-500 hover:text-white hover:border-blue-500"
                  }`}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl">
            <h2 className="mb-4 text-xl font-bold text-gray-900">
              تأكيد الحذف
            </h2>
            <p className="mb-6 text-gray-600">
              هل أنت متأكد من حذف {deleteConfirm.ids.length} طالب؟ لا يمكن
              التراجع عن هذا الإجراء.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteConfirm({ show: false, ids: [] })}
                className="rounded bg-gray-55/20 px-4 py-2 text-gray-700 hover:bg-gray-50 border border-gray-250 transition-all font-semibold"
              >
                إلغاء
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm.ids)}
                className="rounded bg-red-500 px-4 py-2 text-white hover:bg-red-600 transition-all font-semibold"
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
