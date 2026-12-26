"use client";

import PageHeader from "@/components/admin/PageHeader";
import {
  StudentAnswerPreviewModal,
  answerToPreviewData,
} from "@/components/admin/answers/StudentAnswerPreviewModal";
import {
  GradeNavigationRail,
  MasterDetailLayout,
} from "@/components/admin/navigation";
import { useAnswers } from "@/hooks/useAnswers";
import { usePinnedGrades } from "@/hooks/usePinnedGrades";
import { formatEgyptDate, getTimeRemaining } from "@/lib/dateUtils";
import showToast from "@/lib/toast";
import type { Answer } from "@/types/entities";
import {
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Clock,
  Copy,
  Eye,
  EyeOff,
  FileEdit,
  Layers,
  Pencil,
  Pin,
  Plus,
  Search,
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

function getCategoryLabel(answer: Answer): string {
  switch (answer.categoryType) {
    case "LESSON":
      return "درس";
    case "UNIT_EXERCISE":
      return "تمارين وحدة";
    case "EXAM":
      return "امتحان";
    case "OTHER":
      return answer.customTitle || "أخرى";
    default:
      return answer.categoryType;
  }
}

export default function AdminAnswersPage() {
  const router = useRouter();
  const s = useAnswers();
  const { pinnedIds, isPinned, togglePin } = usePinnedGrades();

  const selectedGrade =
    s.grades.find((g) => g.id === s.selectedGradeId) ?? null;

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

  if (s.isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex justify-between items-center">
          <div className="space-y-2">
            <div className="h-8 bg-gray-200 rounded-xl w-48" />
            <div className="h-4 bg-gray-200 rounded-xl w-64" />
          </div>
          <div className="h-12 bg-gray-200 rounded-xl w-40" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 xl:col-span-3 h-96 bg-white rounded-3xl border border-gray-100" />
          <div className="lg:col-span-8 xl:col-span-9 h-96 bg-white rounded-3xl border border-gray-100" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="إدارة الإجابات"
        description="إضافة وإدارة إجابات الدروس والامتحانات مجمّعة حسب المراحل والوحدات"
        action={
          <Link
            href="/admin/answers/new"
            className="inline-flex items-center gap-2 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-5 py-3 rounded-xl font-bold hover:shadow-lg transition-all"
          >
            <Plus className="w-5 h-5" />
            <span>إضافة إجابة جديدة</span>
          </Link>
        }
      />

      <MasterDetailLayout
        activeScopeLabel={selectedGrade?.name || "جميع المراحل"}
        rail={
          <GradeNavigationRail
            grades={s.grades}
            selectedGradeId={s.selectedGradeId}
            onSelectGrade={s.setSelectedGradeId}
            getCount={s.getGradeCount}
            totalCount={s.answers.length}
            pinnedIds={pinnedIds}
            onTogglePin={togglePin}
          />
        }
      >
        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-5">
          {/* Active Scope Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
            <div className="flex items-center gap-3 min-w-0">
              {selectedGrade && (
                <button
                  type="button"
                  onClick={() => s.setSelectedGradeId("")}
                  className="p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 flex-shrink-0 transition-colors"
                  title="عرض جميع المراحل"
                  aria-label="العودة لجميع المراحل"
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
                <CheckSquare className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-extrabold text-[#1A1A1A] truncate">
                  {selectedGrade ? selectedGrade.name : "جميع الإجابات"}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  عرض {s.filteredAnswers.length} إجابة
                  {selectedGrade ? ` • ${selectedGrade.stage}` : ""}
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

          {/* Compact 2-Line Filter Toolbar */}
          <div className="space-y-3">
            {/* Line 1: Search + Publish Status Pills */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="ابحث بالعنوان أو الوصف..."
                  value={s.searchQuery}
                  onChange={(e) => s.setSearchQuery(e.target.value)}
                  className="w-full pr-10 pl-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] outline-none"
                />
              </div>

              <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl flex-shrink-0 overflow-x-auto">
                {(
                  [
                    ["", "الكل"],
                    ["PUBLISHED", "منشور"],
                    ["SCHEDULED", "مجدول"],
                    ["DRAFT", "مسودة"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => s.setFilterStatus(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition-all ${
                      s.filterStatus === key
                        ? "bg-white text-[#1B9AAA] shadow-2xs"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Line 2: File Type Pills + Category + Contextual Unit Filter */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ["", "كل الأنواع"],
                    ["PDF", "PDF"],
                    ["IMAGE", "صور"],
                    ["YOUTUBE", "يوتيوب"],
                    ["EXTERNAL_LINK", "رابط خارجي"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => s.setFilterType(key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all ${
                      s.filterType === key
                        ? "bg-[#1B9AAA] text-white border-[#1B9AAA]"
                        : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={s.filterCategory}
                  onChange={(e) => s.setFilterCategory(e.target.value)}
                  aria-label="تصفية حسب الفئة"
                  className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-extrabold text-gray-700 outline-none focus:bg-white focus:ring-2 focus:ring-[#1B9AAA]"
                >
                  <option value="">كل الفئات</option>
                  <option value="LESSON">درس</option>
                  <option value="UNIT_EXERCISE">تمارين وحدة</option>
                  <option value="EXAM">امتحان</option>
                  <option value="OTHER">أخرى</option>
                </select>

                {selectedGrade && s.gradeUnits.length > 0 && (
                  <select
                    value={s.filterUnitId}
                    onChange={(e) => s.setFilterUnitId(e.target.value)}
                    aria-label="تصفية حسب الوحدة"
                    className="px-3 py-1.5 bg-[#1B9AAA]/8 border border-[#1B9AAA]/30 rounded-xl text-xs font-extrabold text-[#0f6b78] outline-none focus:bg-white focus:ring-2 focus:ring-[#1B9AAA]"
                  >
                    <option value="">كل الوحدات ({s.gradeUnits.length})</option>
                    {s.gradeUnits.map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {unit.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          </div>

          {/* Structured Answer Row Cards */}
          {s.paginatedAnswers.length === 0 ? (
            <div className="py-14 text-center space-y-2 rounded-2xl bg-gray-50/70 border border-dashed border-gray-200">
              <CheckSquare className="w-9 h-9 text-gray-300 mx-auto" />
              <p className="text-sm font-bold text-gray-500">
                {s.searchQuery ||
                s.filterType ||
                s.filterCategory ||
                s.filterStatus ||
                s.selectedGradeId ||
                s.filterUnitId
                  ? "لا توجد إجابات مطابقة لمعايير التصفية"
                  : "لا توجد إجابات حالياً"}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {s.paginatedAnswers.map((answer) => {
                const gradeName =
                  answer.grade?.name || answer.lesson?.unit?.grade?.name;
                const unitName =
                  answer.unit?.name || answer.lesson?.unit?.name;

                return (
                  <div
                    key={answer.id}
                    onClick={() =>
                      router.push(`/admin/answers/${answer.id}/edit`)
                    }
                    className="group flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-gray-50/70 hover:bg-white border border-gray-200/80 hover:border-[#1B9AAA]/40 hover:shadow-xs transition-all cursor-pointer"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-extrabold text-sm sm:text-base text-[#1A1A1A] group-hover:text-[#1B9AAA] transition-colors">
                          {answer.title}
                        </h3>

                        {/* Type Badge */}
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                            answer.type === "PDF"
                              ? "bg-[#EF476F]/12 text-[#EF476F]"
                              : answer.type === "IMAGE"
                                ? "bg-[#1B9AAA]/12 text-[#1B9AAA]"
                                : answer.type === "EXTERNAL_LINK" ||
                                    answer.type === "DRIVE"
                                  ? "bg-[#06D6A0]/15 text-emerald-700"
                                  : "bg-[#FFC43D]/25 text-amber-900"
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

                        {/* Status Badge */}
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                            answer.status === "PUBLISHED"
                              ? "bg-[#06D6A0]/15 text-emerald-800"
                              : answer.status === "SCHEDULED"
                                ? "bg-[#FFC43D]/25 text-amber-900"
                                : "bg-gray-200/80 text-gray-700"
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

                        {!answer.isVisible && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-200 text-gray-600 text-[10px] font-extrabold">
                            <EyeOff className="w-3 h-3" />
                            مخفي
                          </span>
                        )}
                      </div>

                      {/* Metadata Line */}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1 font-bold text-gray-600">
                          <Layers className="w-3.5 h-3.5 text-[#1B9AAA]" />
                          {!selectedGrade && gradeName ? `${gradeName} ‹ ` : ""}
                          {unitName || "بدون وحدة"}
                          {answer.lesson?.name ? ` ‹ ${answer.lesson.name}` : ""}
                        </span>
                        <span>•</span>
                        <span className="font-semibold text-gray-600">
                          {getCategoryLabel(answer)}
                        </span>
                        {answer.publishAt && (
                          <>
                            <span>•</span>
                            <span
                              className={
                                answer.status === "SCHEDULED"
                                  ? "font-bold text-amber-800"
                                  : "text-gray-500"
                              }
                            >
                              {answer.status === "SCHEDULED"
                                ? getTimeRemaining(answer.publishAt)
                                : formatEgyptDate(
                                    answer.publishAt,
                                    "dd/MM/yyyy HH:mm",
                                  )}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* 4 Color-Coded Row Action Icons */}
                    <div
                      className="flex items-center gap-1.5 flex-shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => s.setPreviewAnswer(answer)}
                        className="p-2 rounded-xl bg-[#FFC43D]/20 text-amber-900 border border-[#FFC43D]/45 hover:bg-[#FFC43D]/35 transition-colors"
                        title="معاينة كما يراها الطالب"
                        aria-label={`معاينة ${answer.title}`}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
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
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {s.totalPages > 1 && (
            <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-bold text-gray-500">
                صفحة {s.currentPage} من {s.totalPages} (
                {s.filteredAnswers.length} نتيجة)
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    s.setCurrentPage((prev) => Math.max(1, prev - 1))
                  }
                  disabled={s.currentPage === 1}
                  className="px-3.5 py-2 border border-gray-200 rounded-xl text-xs font-extrabold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                >
                  السابق
                </button>
                {Array.from({ length: s.totalPages }, (_, i) => i + 1)
                  .filter(
                    (page) =>
                      page === 1 ||
                      page === s.totalPages ||
                      Math.abs(page - s.currentPage) <= 1,
                  )
                  .map((page, index, array) => (
                    <div key={page} className="flex items-center gap-1">
                      {index > 0 && array[index - 1] !== page - 1 && (
                        <span className="px-1.5 text-gray-400">...</span>
                      )}
                      <button
                        type="button"
                        onClick={() => s.setCurrentPage(page)}
                        className={`w-9 h-9 rounded-xl text-xs font-extrabold transition-all ${
                          s.currentPage === page
                            ? "bg-[#1B9AAA] text-white shadow-xs"
                            : "border border-gray-200 text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        {page}
                      </button>
                    </div>
                  ))}
                <button
                  type="button"
                  onClick={() =>
                    s.setCurrentPage((prev) =>
                      Math.min(s.totalPages, prev + 1),
                    )
                  }
                  disabled={s.currentPage === s.totalPages}
                  className="px-3.5 py-2 border border-gray-200 rounded-xl text-xs font-extrabold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                >
                  التالي
                </button>
              </div>
            </div>
          )}
        </section>
      </MasterDetailLayout>

      {s.previewAnswer && (
        <StudentAnswerPreviewModal
          formData={answerToPreviewData(s.previewAnswer)}
          gradeName={
            s.previewAnswer.grade?.name ||
            s.previewAnswer.lesson?.unit?.grade?.name
          }
          unitName={
            s.previewAnswer.unit?.name || s.previewAnswer.lesson?.unit?.name
          }
          lessonName={s.previewAnswer.lesson?.name}
          editHref={`/admin/answers/${s.previewAnswer.id}/edit`}
          footerNote="معاينة بطاقة الإجابة كما تظهر للطلاب في صفحة /answers."
          getYouTubeEmbedUrl={s.getYouTubeEmbedUrl}
          onClose={() => s.setPreviewAnswer(null)}
        />
      )}
    </div>
  );
}
