"use client";

import PageHeader from "@/components/admin/PageHeader";
import { getTimeRemaining } from "@/lib/dateUtils";
import { useQuizzes } from "@/hooks/useQuizzes";
import QuizForm from "@/components/admin/quizzes/QuizForm";
import { 
  Pencil, 
  Trash2, 
  Share2, 
  ExternalLink, 
  Plus, 
  AlertTriangle 
} from "lucide-react";

export default function AdminQuizzesPage() {
  const {
    quizzes,
    grades,
    units,
    lessons,
    isLoading,
    showForm,
    setShowForm,
    editingQuiz,
    deleteConfirm,
    setDeleteConfirm,
    formData,
    setFormData,
    selectedGrade,
    selectedUnit,
    currentPage,
    setCurrentPage,
    searchQuery,
    setSearchQuery,
    filterCategory,
    setFilterCategory,
    filterStatus,
    setFilterStatus,
    handleGradeChange,
    handleUnitChange,
    resetForm,
    handleSubmit,
    handleEdit,
    handleDelete,
    handleShare,
    totalPages,
    paginatedQuizzes,
  } = useQuizzes();

  const getCategoryLabel = (category: string, customTitle?: string) => {
    switch (category) {
      case "LESSON":
        return "درس";
      case "UNIT_EXERCISE":
        return "تمارين وحدة";
      case "EXAM":
        return "امتحان";
      case "OTHER":
        return customTitle || "أخرى";
      default:
        return category;
    }
  };

  const getStatusBadge = (status: string, publishAt?: string) => {
    const colors = {
      DRAFT: "bg-gray-100 text-gray-700",
      SCHEDULED: "bg-[#FFC43D]/10 text-[#FFC43D]",
      PUBLISHED: "bg-[#06D6A0]/10 text-[#06D6A0]",
    };

    let label =
      status === "DRAFT" ? "مسودة" : status === "SCHEDULED" ? "مجدول" : "منشور";

    if (status === "SCHEDULED" && publishAt) {
      const remaining = getTimeRemaining(new Date(publishAt));
      label = remaining;
    }

    return (
      <span
        className={`px-3 py-1 rounded-full text-sm font-semibold ${colors[status as keyof typeof colors]}`}
      >
        {label}
      </span>
    );
  };

  return (
    <div>
      <PageHeader
        title="إدارة الاختبارات"
        description="إضافة وتعديل الاختبارات التفاعلية"
        action={
          <button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="px-6 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold hover:shadow-lg transition-all flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span>إضافة اختبار جديد</span>
          </button>
        }
      />

      {/* Filters */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            placeholder="بحث..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
          />

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
          >
            <option value="">كل الفئات</option>
            <option value="LESSON">درس</option>
            <option value="UNIT_EXERCISE">تمارين وحدة</option>
            <option value="EXAM">امتحان</option>
            <option value="OTHER">أخرى</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
          >
            <option value="">كل الحالات</option>
            <option value="DRAFT">مسودة</option>
            <option value="SCHEDULED">مجدول</option>
            <option value="PUBLISHED">منشور</option>
          </select>
        </div>
      </div>

      {/* Quizzes Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                  العنوان
                </th>
                <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                  الفئة
                </th>
                <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                  المدة
                </th>
                <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                  حالة النشر
                </th>
                <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                  المرحلة/الوحدة
                </th>
                <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                  إجراءات
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-12 text-center text-gray-500"
                  >
                    جاري التحميل...
                  </td>
                </tr>
              ) : paginatedQuizzes.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-12 text-center text-gray-500"
                  >
                    لا توجد اختبارات
                  </td>
                </tr>
              ) : (
                paginatedQuizzes.map((quiz: any) => (
                  <tr key={quiz.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-gray-900">
                        {quiz.title}
                      </div>
                      {quiz.description && (
                        <div className="text-sm text-gray-500 mt-1">
                          {quiz.description.substring(0, 60)}
                          {quiz.description.length > 60 && "..."}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {getCategoryLabel(quiz.categoryType, quiz.customTitle)}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {quiz.duration ? `${quiz.duration} دقيقة` : "-"}
                    </td>
                    <td className="px-6 py-4">
                      {getStatusBadge(quiz.status, quiz.publishAt)}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {quiz.lesson
                        ? `${quiz.lesson.unit.grade.name} - ${quiz.lesson.unit.name}`
                        : quiz.unit
                          ? `${quiz.unit.grade.name} - ${quiz.unit.name}`
                          : quiz.grade
                            ? quiz.grade.name
                            : "-"}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => handleEdit(quiz)}
                          className="text-[#1B9AAA] hover:text-[#06D6A0] transition-colors"
                          title="تعديل"
                        >
                          <Pencil className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handleShare(quiz.id)}
                          className="text-[#9B59B6] hover:text-[#8E44AD] transition-colors"
                          title="مشاركة"
                        >
                          <Share2 className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() =>
                            setDeleteConfirm({ show: true, id: quiz.id })
                          }
                          className="text-[#EF476F] hover:text-red-600 transition-colors"
                          title="حذف"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                        <a
                          href={quiz.googleFormUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#FFC43D] hover:text-[#EF476F] transition-colors"
                          title="فتح النموذج"
                        >
                          <ExternalLink className="w-5 h-5" />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="border-t border-gray-200 px-6 py-4 flex items-center justify-between">
            <div className="text-sm text-gray-600">
              صفحة {currentPage} من {totalPages}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="px-4 py-2 border border-gray-200 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
              >
                السابق
              </button>
              <button
                onClick={() =>
                  setCurrentPage(Math.min(totalPages, currentPage + 1))
                }
                disabled={currentPage === totalPages}
                className="px-4 py-2 border border-gray-200 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
              >
                التالي
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Form Modal */}
      {showForm && (
        <QuizForm
          formData={formData}
          setFormData={setFormData}
          grades={grades}
          units={units}
          lessons={lessons}
          selectedGrade={selectedGrade}
          selectedUnit={selectedUnit}
          handleGradeChange={handleGradeChange}
          handleUnitChange={handleUnitChange}
          editingQuiz={editingQuiz}
          onSubmit={handleSubmit}
          onClose={() => {
            setShowForm(false);
            resetForm();
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm.show && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setDeleteConfirm({ show: false, id: null })}
        >
          <div
            className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-16 h-16 rounded-full bg-[#EF476F]/10 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-[#EF476F]" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 text-center mb-2">
              تأكيد الحذف
            </h3>
            <p className="text-gray-600 text-center mb-6">
              هل أنت متأكد من حذف هذا الاختبار؟ لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="flex gap-4">
              <button
                onClick={() => setDeleteConfirm({ show: false, id: null })}
                className="flex-1 px-6 py-3 border-2 border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-50 transition-all"
              >
                إلغاء
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 px-6 py-3 bg-[#EF476F] text-white rounded-xl font-bold hover:bg-red-600 transition-all"
              >
                حذف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
