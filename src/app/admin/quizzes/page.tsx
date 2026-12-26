"use client";

import PageHeader from "@/components/admin/PageHeader";
import QuickActionsDropdown from "@/components/admin/QuickActionsDropdown";
import { getTimeRemaining } from "@/lib/dateUtils";
import { toSafeHref } from "@/lib/urlSafety";
import { useQuizzes } from "@/hooks/useQuizzes";
import QuizForm from "@/components/admin/quizzes/QuizForm";
import Link from "next/link";
import {
  Pencil,
  Share2,
  ExternalLink,
  Plus,
  AlertTriangle,
  Copy,
  Eye,
  EyeOff,
  Globe,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";

export default function AdminQuizzesPage() {
  const router = useRouter();
  const {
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
    totalPages,
    paginatedQuizzes,
  } = useQuizzes();

  const getCategoryLabel = (category: string, customTitle?: string | null) => {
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

  const getStatusBadge = (status: string, publishAt?: string | null) => {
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
          <>
            <div className="flex sm:hidden items-center gap-2">
              <Link
                href="/admin/quizzes/new"
                className="flex-1 px-4 py-2.5 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>اختبار تفاعلي</span>
              </Link>
              <QuickActionsDropdown
                label="المزيد"
                items={[
                  {
                    key: "google-form",
                    label: "إضافة Google Form",
                    icon: <Plus className="w-4 h-4" />,
                    onClick: () => {
                      resetForm();
                      setShowForm(true);
                    },
                  },
                ]}
              />
            </div>

            <div className="hidden sm:flex flex-wrap items-center gap-3">
              <Link
                href="/admin/quizzes/new"
                className="px-5 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold hover:shadow-lg transition-all flex items-center gap-2"
              >
                <Sparkles className="w-5 h-5" />
                <span>إنشاء اختبار تفاعلي</span>
              </Link>
              <button
                onClick={() => {
                  resetForm();
                  setShowForm(true);
                }}
                className="px-4 py-3 bg-white border-2 border-gray-200 text-gray-700 rounded-xl font-bold hover:border-[#1B9AAA] hover:text-[#1B9AAA] transition-all flex items-center gap-2"
              >
                <Plus className="w-5 h-5" />
                <span>إضافة Google Form</span>
              </button>
            </div>
          </>
        }
      />

      {/* Filters */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <input
            type="text"
            placeholder="بحث..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
          />

          <select
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value)}
            className="px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
          >
            <option value="">كل الأنواع</option>
            <option value="NATIVE">اختبار تفاعلي</option>
            <option value="GOOGLE_FORM">Google Form</option>
          </select>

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
                paginatedQuizzes.map((quiz) => {
                  const openQuiz = () => {
                    if (quiz.mode === "GOOGLE_FORM") {
                      handleEdit(quiz);
                    } else {
                      router.push(`/admin/quizzes/${quiz.id}/edit`);
                    }
                  };

                  return (
                  <tr
                    key={quiz.id}
                    onClick={openQuiz}
                    className="hover:bg-[#1B9AAA]/[0.04] cursor-pointer transition-colors group"
                  >
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-gray-900 group-hover:text-[#1B9AAA] transition-colors">
                          {quiz.title}
                        </span>
                        {quiz.mode === "GOOGLE_FORM" ? (
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600">
                            Google Form
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-[#1B9AAA]/10 text-[#1B9AAA]">
                            تفاعلي ({quiz._count?.questions ?? 0} سؤال)
                          </span>
                        )}
                        {(quiz.pendingReviewCount ?? 0) > 0 && (
                          <Link
                            href={`/admin/quizzes/${quiz.id}/analytics?tab=grading`}
                            onClick={(e) => e.stopPropagation()}
                            className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#FFC43D]/20 text-amber-800 hover:bg-[#FFC43D]/30"
                          >
                            {quiz.pendingReviewCount} بانتظار التصحيح
                          </Link>
                        )}
                      </div>
                      {quiz.description && (
                        <div className="text-sm text-gray-500 mt-1">
                          {quiz.description.substring(0, 60)}
                          {quiz.description.length > 60 && "..."}
                        </div>
                      )}
                      {quiz.mode !== "GOOGLE_FORM" && (
                        <div className="text-xs text-gray-500 mt-1">
                          المحاولات: {quiz._count?.attempts ?? 0}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {getCategoryLabel(quiz.categoryType, quiz.customTitle)}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {quiz.duration ? `${quiz.duration} دقيقة` : "-"}
                    </td>
                    <td
                      className="px-6 py-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {getStatusBadge(quiz.status, quiz.publishAt)}
                        {quiz.status !== "PUBLISHED" || !quiz.isVisible ? (
                          <button
                            type="button"
                            onClick={() => handleTogglePublish(quiz)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#06D6A0]/15 text-emerald-800 hover:bg-[#06D6A0]/25 transition-colors"
                            title="نشر الاختبار فوراً للطلاب"
                          >
                            <Globe className="w-3.5 h-3.5" />
                            <span>نشر الآن</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleTogglePublish(quiz)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold text-gray-500 hover:bg-gray-100 transition-colors"
                            title="إيقاف النشر (تحويل لمسودة)"
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {quiz.lesson
                        ? `${quiz.lesson.unit.grade.name} - ${quiz.lesson.unit.name}`
                        : quiz.unit
                          ? `${quiz.unit.grade?.name ?? ""} - ${quiz.unit.name}`
                          : quiz.grade
                            ? quiz.grade.name
                            : "-"}
                    </td>
                    <td
                      className="px-6 py-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2">
                        {quiz.mode === "GOOGLE_FORM" ? (
                          <>
                            {toSafeHref(quiz.googleFormUrl) && (
                              <a
                                href={toSafeHref(quiz.googleFormUrl)!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-2 rounded-xl bg-[#FFC43D]/20 text-amber-800 hover:bg-[#FFC43D]/35 transition-colors"
                                title="معاينة النموذج"
                                aria-label={`معاينة ${quiz.title}`}
                              >
                                <ExternalLink className="w-4 h-4" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => handleEdit(quiz)}
                              className="p-2 rounded-xl bg-[#1B9AAA]/12 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white transition-colors"
                              title="تعديل الاختبار"
                              aria-label={`تعديل ${quiz.title}`}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <>
                            <Link
                              href={`/admin/quizzes/${quiz.id}/preview`}
                              className="p-2 rounded-xl bg-[#FFC43D]/20 text-amber-800 hover:bg-[#FFC43D]/35 transition-colors"
                              title="معاينة الاختبار"
                              aria-label={`معاينة ${quiz.title}`}
                            >
                              <Eye className="w-4 h-4" />
                            </Link>
                            <Link
                              href={`/admin/quizzes/${quiz.id}/edit`}
                              className="p-2 rounded-xl bg-[#1B9AAA]/12 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white transition-colors"
                              title="تعديل الاختبار"
                              aria-label={`تعديل ${quiz.title}`}
                            >
                              <Pencil className="w-4 h-4" />
                            </Link>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopyLink(quiz.id)}
                          className="p-2 rounded-xl bg-gray-100 text-gray-600 hover:bg-[#1B9AAA]/12 hover:text-[#1B9AAA] transition-colors"
                          title="نسخ رابط الاختبار"
                          aria-label={`نسخ رابط ${quiz.title}`}
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShare(quiz.id)}
                          className="p-2 rounded-xl bg-[#06D6A0]/15 text-emerald-700 hover:bg-[#06D6A0] hover:text-white transition-colors"
                          title="نشر الرابط"
                          aria-label={`نشر رابط ${quiz.title}`}
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })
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
          onDeleteRequest={
            editingQuiz
              ? () => {
                  const id = editingQuiz.id;
                  setShowForm(false);
                  resetForm();
                  setDeleteConfirm({ show: true, id });
                }
              : undefined
          }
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
