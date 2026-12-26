"use client";

import PageHeader from "@/components/admin/PageHeader";
import { formatEgyptDate, getTimeRemaining } from "@/lib/dateUtils";
import showToast from "@/lib/toast";
import { openSafeExternalUrl, toSafeHref } from "@/lib/urlSafety";
import { useAnswers } from "@/hooks/useAnswers";
import AnswerForm from "@/components/admin/answers/AnswerForm";
import { PreviewModal } from "@/components/admin/answers/PreviewModal";
import Image from "next/image";
import { 
  Eye, 
  Pencil, 
  Trash2, 
  Share2, 
  ExternalLink, 
  EyeOff, 
  CheckCircle2, 
  Clock, 
  FileEdit,
  AlertTriangle,
  X
} from "lucide-react";

export default function AdminAnswersPage() {
  const s = useAnswers();

  if (s.isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex justify-between items-center mb-6">
          <div className="space-y-2">
            <div className="h-8 bg-gray-200 rounded-xl w-48"></div>
            <div className="h-4 bg-gray-200 rounded-xl w-64"></div>
          </div>
          <div className="h-12 bg-gray-200 rounded-xl w-40"></div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-6 grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="h-10 bg-gray-200 rounded-lg md:col-span-2"></div>
          <div className="h-10 bg-gray-200 rounded-lg"></div>
          <div className="h-10 bg-gray-200 rounded-lg"></div>
          <div className="h-10 bg-gray-200 rounded-lg"></div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
          <div className="p-6 space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex justify-between items-center py-4 border-b border-gray-100 last:border-0">
                <div className="space-y-2 flex-1">
                  <div className="h-5 bg-gray-200 rounded-lg w-1/3"></div>
                  <div className="h-4 bg-gray-200 rounded-lg w-1/4"></div>
                </div>
                <div className="flex gap-2">
                  <div className="h-8 bg-gray-200 rounded-lg w-16"></div>
                  <div className="h-8 bg-gray-200 rounded-lg w-16"></div>
                  <div className="h-8 bg-gray-200 rounded-lg w-8"></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const totalPages = Math.ceil(s.getFilteredAnswers().length / s.itemsPerPage);

  return (
    <div>
      <PageHeader
        title="إدارة الإجابات"
        description="إضافة وإدارة إجابات الدروس والامتحانات"
        action={
          <button
            onClick={() => {
              if (s.showForm) {
                s.setShowForm(false);
                s.setEditingAnswer(null);
                s.resetForm();
              } else {
                s.setShowForm(true);
              }
            }}
            className="bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all"
          >
            {s.showForm ? "إلغاء" : "+ إضافة إجابة جديدة"}
          </button>
        }
      />

      {s.showForm && (
        <AnswerForm
          formData={s.formData}
          setFormData={s.setFormData}
          editingAnswer={s.editingAnswer}
          grades={s.grades}
          units={s.units}
          lessons={s.lessons}
          selectedGrade={s.selectedGrade}
          selectedUnit={s.selectedUnit}
          uploadProgress={s.uploadProgress}
          onGradeChange={s.handleGradeChange}
          onUnitChange={s.handleUnitChange}
          onFileUpload={s.handleFileUpload}
          onSubmit={s.handleSubmit}
          onClose={() => {
            s.setShowForm(false);
            s.setEditingAnswer(null);
            s.resetForm();
          }}
          getYouTubeEmbedUrl={s.getYouTubeEmbedUrl}
        />
      )}

      {s.deleteConfirm.show && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4"
          onClick={() => s.setDeleteConfirm({ show: false, id: null })}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 bg-red-100 rounded-full text-red-600">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-center mb-2 text-gray-900">
                تأكيد الحذف
              </h3>
              <p className="text-gray-600 text-center mb-6">
                هل أنت متأكد من حذف هذه الإجابة؟ لا يمكن التراجع عن هذا الإجراء.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() =>
                    s.deleteConfirm.id && s.handleDelete(s.deleteConfirm.id)
                  }
                  className="flex-1 bg-red-500 text-white px-4 py-3 rounded-xl font-bold hover:bg-red-600 transition-all"
                >
                  حذف
                </button>
                <button
                  onClick={() => s.setDeleteConfirm({ show: false, id: null })}
                  className="flex-1 bg-white border-2 border-gray-300 text-gray-700 px-4 py-3 rounded-xl font-bold hover:bg-gray-50 transition-all"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              بحث
            </label>
            <input
              type="text"
              placeholder="ابحث بالعنوان أو الوصف..."
              value={s.searchQuery}
              onChange={(e) => {
                s.setSearchQuery(e.target.value);
                s.setCurrentPage(1);
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              نوع الملف
            </label>
            <select
              value={s.filterType}
              onChange={(e) => {
                s.setFilterType(e.target.value);
                s.setCurrentPage(1);
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
            >
              <option value="">الكل</option>
              <option value="PDF">PDF</option>
              <option value="IMAGE">صورة</option>
              <option value="YOUTUBE">يوتيوب</option>
              <option value="EXTERNAL_LINK">رابط خارجي</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              الفئة
            </label>
            <select
              value={s.filterCategory}
              onChange={(e) => {
                s.setFilterCategory(e.target.value);
                s.setCurrentPage(1);
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
            >
              <option value="">الكل</option>
              <option value="LESSON">درس</option>
              <option value="UNIT_EXERCISE">تمارين وحدة</option>
              <option value="EXAM">امتحان</option>
              <option value="OTHER">أخرى</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              حالة النشر
            </label>
            <select
              value={s.filterStatus}
              onChange={(e) => {
                s.setFilterStatus(e.target.value);
                s.setCurrentPage(1);
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
            >
              <option value="">الكل</option>
              <option value="DRAFT">مسودة</option>
              <option value="SCHEDULED">مجدول</option>
              <option value="PUBLISHED">منشور</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                  العنوان
                </th>
                <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                  النوع
                </th>
                <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                  الفئة
                </th>
                <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                  حالة النشر
                </th>
                <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                  المرحلة / الوحدة
                </th>
                <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                  إجراءات
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {s.getPaginatedAnswers().length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-12 text-center text-gray-500"
                  >
                    {s.searchQuery || s.filterType || s.filterCategory || s.filterStatus
                      ? "لا توجد نتائج للبحث"
                      : "لا توجد إجابات حالياً"}
                  </td>
                </tr>
              ) : (
                s.getPaginatedAnswers().map((answer) => (
                  <tr key={answer.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-gray-900 font-semibold">
                      {answer.title}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                          answer.type === "PDF"
                            ? "bg-red-100 text-red-700"
                            : answer.type === "IMAGE"
                              ? "bg-blue-100 text-blue-700"
                              : answer.type === "EXTERNAL_LINK" ||
                                  answer.type === "DRIVE"
                                ? "bg-teal-100 text-teal-700"
                                : "bg-purple-100 text-purple-700"
                        }`}
                      >
                        {answer.type === "DRIVE" ? "LINK" : answer.type}
                        {answer.type === "IMAGE" &&
                          (answer.images?.length ?? 0) > 0 && (
                            <span className="mr-1">
                              ({answer.images?.length})
                            </span>
                          )}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-600">
                      {answer.categoryType === "LESSON"
                        ? "درس"
                        : answer.categoryType === "UNIT_EXERCISE"
                          ? "تمارين وحدة"
                          : answer.categoryType === "EXAM"
                            ? "امتحان"
                            : answer.customTitle || "أخرى"}
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-1">
                        <span
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold ${
                            answer.status === "PUBLISHED"
                              ? "bg-green-100 text-green-700"
                              : answer.status === "SCHEDULED"
                                ? "bg-yellow-100 text-yellow-700"
                                : "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {answer.status === "PUBLISHED" ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-green-700" />
                              منشور
                            </>
                          ) : answer.status === "SCHEDULED" ? (
                            <>
                              <Clock className="w-3 h-3 text-yellow-700" />
                              مجدول
                            </>
                          ) : (
                            <>
                              <FileEdit className="w-3 h-3 text-gray-700" />
                              مسودة
                            </>
                          )}
                        </span>
                        {answer.publishAt && (
                          <div className="text-xs text-gray-500">
                            {answer.status === "SCHEDULED" ? (
                              <span className="font-medium text-yellow-600">
                                {getTimeRemaining(answer.publishAt)}
                              </span>
                            ) : (
                              <span>
                                {formatEgyptDate(
                                  answer.publishAt,
                                  "dd/MM/yyyy HH:mm",
                                )}
                              </span>
                            )}
                          </div>
                        )}
                        {!answer.isVisible && (
                          <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                            <EyeOff className="w-3 h-3" />
                            مخفي
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-600 text-sm">
                      {answer.grade?.name || answer.lesson?.unit?.grade?.name} /{" "}
                      {answer.unit?.name || answer.lesson?.unit?.name}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        {(answer.type === "PDF" || answer.type === "IMAGE") && (
                          <button
                            onClick={() =>
                              s.setPreviewModal({
                                show: true,
                                type: answer.type,
                                url: answer.url || "",
                                images: answer.images || [],
                                title: answer.title,
                              })
                            }
                            className="text-green-600 hover:text-green-800 p-1"
                            title="معاينة"
                          >
                            <Eye className="w-5 h-5" />
                          </button>
                        )}
                        {toSafeHref(answer.externalUrl) && (
                          <button
                            onClick={() =>
                              openSafeExternalUrl(answer.externalUrl)
                            }
                            className="text-yellow-600 hover:text-yellow-800 p-1"
                            title="فتح الرابط الخارجي"
                          >
                            <ExternalLink className="w-5 h-5" />
                          </button>
                        )}
                        <button
                          onClick={async () => {
                            const gradeSlug =
                              answer.grade?.slug ||
                              answer.lesson?.unit?.grade?.slug;
                            const unitSlug =
                              answer.unit?.slug || answer.lesson?.unit?.slug;

                            if (!gradeSlug || !unitSlug) {
                              showToast.error(
                                "لا يمكن مشاركة هذه الإجابة - معلومات المرحلة أو الوحدة مفقودة",
                              );
                              return;
                            }
                            const params = new URLSearchParams();
                            params.set("grade", gradeSlug);
                            params.set("unit", unitSlug);
                            const url = `${window.location.origin}/answers?${params.toString()}`;

                            if (navigator.share) {
                              try {
                                await navigator.share({
                                  title: answer.title,
                                  url: url,
                                });
                              } catch {
                                // Share cancelled by user
                              }
                            } else {
                              try {
                                await navigator.clipboard.writeText(url);
                                showToast.success("تم نسخ الرابط بنجاح");
                              } catch {
                                showToast.error("فشل نسخ الرابط");
                              }
                            }
                          }}
                          className="text-teal-600 hover:text-teal-800 p-1"
                          title="مشاركة رابط الإجابة"
                        >
                          <Share2 className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => s.handleEdit(answer)}
                          className="text-blue-600 hover:text-blue-800 p-1"
                          title="تعديل"
                        >
                          <Pencil className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() =>
                            s.setDeleteConfirm({ show: true, id: answer.id })
                          }
                          className="text-red-600 hover:text-red-800 p-1"
                          title="حذف"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mt-4">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-600">
              عرض {(s.currentPage - 1) * s.itemsPerPage + 1} إلى{" "}
              {Math.min(
                s.currentPage * s.itemsPerPage,
                s.getFilteredAnswers().length,
              )}{" "}
              من {s.getFilteredAnswers().length} نتيجة
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => s.setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={s.currentPage === 1}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                السابق
              </button>
              <div className="flex gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(
                    (page) =>
                      page === 1 ||
                      page === totalPages ||
                      Math.abs(page - s.currentPage) <= 1,
                  )
                  .map((page, index, array) => (
                    <div key={page} className="flex gap-1">
                      {index > 0 && array[index - 1] !== page - 1 && (
                        <span className="px-2 py-2 text-gray-400">...</span>
                      )}
                      <button
                        onClick={() => s.setCurrentPage(page)}
                        className={`px-4 py-2 rounded-lg ${
                          s.currentPage === page
                            ? "bg-[#1B9AAA] text-white"
                            : "border border-gray-300 hover:bg-gray-50"
                        }`}
                      >
                        {page}
                      </button>
                    </div>
                  ))}
              </div>
              <button
                onClick={() =>
                  s.setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                }
                disabled={s.currentPage === totalPages}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                التالي
              </button>
            </div>
          </div>
        </div>
      )}

      <PreviewModal
        state={s.previewModal}
        onClose={() =>
          s.setPreviewModal({
            show: false,
            type: null,
            url: "",
            images: [],
            title: "",
          })
        }
        getYouTubeEmbedUrl={s.getYouTubeEmbedUrl}
      />

      {/* Image Lightbox Modal */}
      {s.imageLightbox.show && (
        <div
          className="fixed inset-0 bg-black/95 z-[60] flex items-center justify-center p-4"
          onClick={() => s.setImageLightbox({ show: false, imagePath: "" })}
        >
          <div className="relative max-w-7xl w-full h-full flex items-center justify-center">
            <button
              onClick={() => s.setImageLightbox({ show: false, imagePath: "" })}
              className="absolute top-4 right-4 w-12 h-12 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-all z-10"
            >
              <X className="w-6 h-6" />
            </button>
            <div className="relative max-w-full max-h-full">
              <Image
                src={s.imageLightbox.imagePath}
                alt="Preview"
                width={1920}
                height={1080}
                className="max-w-full max-h-[90vh] object-contain"
                onClick={(e) => e.stopPropagation()}
              />
            </div>
            <a
              href={s.imageLightbox.imagePath}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all flex items-center gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              <ExternalLink className="w-5 h-5" />
              فتح في نافذة جديدة
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
