"use client";

import PageHeader from "@/components/admin/PageHeader";
import { PreviewModal } from "@/components/admin/answers/PreviewModal";
import { useAnswers } from "@/hooks/useAnswers";
import { formatEgyptDate, getTimeRemaining } from "@/lib/dateUtils";
import showToast from "@/lib/toast";
import { openSafeExternalUrl, toSafeHref } from "@/lib/urlSafety";
import type { Answer } from "@/types/entities";
import {
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileEdit,
  Pencil,
  Plus,
  Share2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

function buildAnswerPublicUrl(answer: Answer): string | null {
  const gradeSlug = answer.grade?.slug || answer.lesson?.unit?.grade?.slug;
  const unitSlug = answer.unit?.slug || answer.lesson?.unit?.slug;
  if (!gradeSlug || !unitSlug) return null;
  const params = new URLSearchParams();
  params.set("grade", gradeSlug);
  params.set("unit", unitSlug);
  return `${window.location.origin}/answers?${params.toString()}`;
}

export default function AdminAnswersPage() {
  const router = useRouter();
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
              <div
                key={i}
                className="flex justify-between items-center py-4 border-b border-gray-100 last:border-0"
              >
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

  const handleCopyAnswerLink = async (answer: Answer) => {
    const url = buildAnswerPublicUrl(answer);
    if (!url) {
      showToast.error(
        "لا يمكن نسخ الرابط - معلومات المرحلة أو الوحدة مفقودة",
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast.success("تم نسخ الرابط بنجاح");
    } catch {
      showToast.error("فشل نسخ الرابط");
    }
  };

  const handleShareAnswer = async (answer: Answer) => {
    const url = buildAnswerPublicUrl(answer);
    if (!url) {
      showToast.error(
        "لا يمكن مشاركة هذه الإجابة - معلومات المرحلة أو الوحدة مفقودة",
      );
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: answer.title, url });
      } catch {
        // Share cancelled by user
      }
    } else {
      await handleCopyAnswerLink(answer);
    }
  };

  return (
    <div>
      <PageHeader
        title="إدارة الإجابات"
        description="إضافة وإدارة إجابات الدروس والامتحانات"
        action={
          <Link
            href="/admin/answers/new"
            className="inline-flex items-center gap-2 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all"
          >
            <Plus className="w-5 h-5" />
            <span>إضافة إجابة جديدة</span>
          </Link>
        }
      />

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

      {/* Answers Table */}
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
                    {s.searchQuery ||
                    s.filterType ||
                    s.filterCategory ||
                    s.filterStatus
                      ? "لا توجد نتائج للبحث"
                      : "لا توجد إجابات حالياً"}
                  </td>
                </tr>
              ) : (
                s.getPaginatedAnswers().map((answer) => (
                  <tr
                    key={answer.id}
                    onClick={() =>
                      router.push(`/admin/answers/${answer.id}/edit`)
                    }
                    className="hover:bg-[#1B9AAA]/[0.04] cursor-pointer transition-colors group"
                  >
                    <td className="px-6 py-4 text-gray-900 font-semibold group-hover:text-[#1B9AAA] transition-colors">
                      {answer.title}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                          answer.type === "PDF"
                            ? "bg-[#EF476F]/12 text-[#EF476F]"
                            : answer.type === "IMAGE"
                              ? "bg-[#1B9AAA]/12 text-[#1B9AAA]"
                              : answer.type === "EXTERNAL_LINK" ||
                                  answer.type === "DRIVE"
                                ? "bg-[#06D6A0]/15 text-emerald-700"
                                : "bg-[#FFC43D]/25 text-amber-800"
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
                              ? "bg-[#06D6A0]/15 text-emerald-700"
                              : answer.status === "SCHEDULED"
                                ? "bg-[#FFC43D]/25 text-amber-800"
                                : "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {answer.status === "PUBLISHED" ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              منشور
                            </>
                          ) : answer.status === "SCHEDULED" ? (
                            <>
                              <Clock className="w-3 h-3" />
                              مجدول
                            </>
                          ) : (
                            <>
                              <FileEdit className="w-3 h-3" />
                              مسودة
                            </>
                          )}
                        </span>
                        {answer.publishAt && (
                          <div className="text-xs text-gray-500">
                            {answer.status === "SCHEDULED" ? (
                              <span className="font-medium text-amber-700">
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
                    <td
                      className="px-6 py-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2">
                        {(answer.type === "PDF" ||
                          answer.type === "IMAGE" ||
                          answer.type === "YOUTUBE") && (
                          <button
                            type="button"
                            onClick={() =>
                              s.setPreviewModal({
                                show: true,
                                type: answer.type,
                                url: answer.url || "",
                                images: answer.images || [],
                                title: answer.title,
                              })
                            }
                            className="p-2 rounded-xl bg-[#FFC43D]/20 text-amber-800 hover:bg-[#FFC43D]/35 transition-colors"
                            title="معاينة الإجابة"
                            aria-label={`معاينة ${answer.title}`}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}
                        {toSafeHref(answer.externalUrl) && (
                          <button
                            type="button"
                            onClick={() =>
                              openSafeExternalUrl(answer.externalUrl)
                            }
                            className="p-2 rounded-xl bg-[#FFC43D]/20 text-amber-800 hover:bg-[#FFC43D]/35 transition-colors"
                            title="فتح الرابط الخارجي"
                            aria-label={`فتح رابط ${answer.title}`}
                          >
                            <ExternalLink className="w-4 h-4" />
                          </button>
                        )}
                        <Link
                          href={`/admin/answers/${answer.id}/edit`}
                          className="p-2 rounded-xl bg-[#1B9AAA]/12 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white transition-colors"
                          title="تعديل الإجابة"
                          aria-label={`تعديل ${answer.title}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleCopyAnswerLink(answer)}
                          className="p-2 rounded-xl bg-gray-100 text-gray-600 hover:bg-[#1B9AAA]/12 hover:text-[#1B9AAA] transition-colors"
                          title="نسخ الرابط"
                          aria-label={`نسخ رابط ${answer.title}`}
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShareAnswer(answer)}
                          className="p-2 rounded-xl bg-[#06D6A0]/15 text-emerald-700 hover:bg-[#06D6A0] hover:text-white transition-colors"
                          title="نشر الرابط"
                          aria-label={`نشر رابط ${answer.title}`}
                        >
                          <Share2 className="w-4 h-4" />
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
                onClick={() =>
                  s.setCurrentPage((prev) => Math.max(1, prev - 1))
                }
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
    </div>
  );
}
