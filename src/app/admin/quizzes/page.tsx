"use client";

import PageHeader from "@/components/admin/PageHeader";
import QuickActionsDropdown from "@/components/admin/QuickActionsDropdown";
import {
  GradeNavigationRail,
  MasterDetailLayout,
} from "@/components/admin/navigation";
import ConfirmDeleteDialog from "@/components/admin/participants/ConfirmDeleteDialog";
import QuizForm from "@/components/admin/quizzes/QuizForm";
import { usePinnedGrades } from "@/hooks/usePinnedGrades";
import { useQuizzes } from "@/hooks/useQuizzes";
import { getTimeRemaining } from "@/lib/dateUtils";
import { toSafeHref } from "@/lib/urlSafety";
import {
  ArrowRight,
  ClipboardList,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Layers,
  Pencil,
  Pin,
  Plus,
  Search,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

function getCategoryLabel(category: string, customTitle?: string | null) {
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
}

export default function AdminQuizzesPage() {
  const router = useRouter();
  const { pinnedIds, isPinned, togglePin } = usePinnedGrades();
  const {
    quizzes,
    grades,
    units,
    lessons,
    filterGradeUnits,
    isLoading,
    isDeleting,
    showForm,
    setShowForm,
    editingQuiz,
    deleteConfirm,
    setDeleteConfirm,
    formData,
    setFormData,
    selectedGrade,
    selectedUnit,
    filterGradeId,
    setFilterGradeId,
    filterUnitId,
    setFilterUnitId,
    filterPendingOnly,
    setFilterPendingOnly,
    pendingQuizzesCount,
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
    getGradeCount,
    filteredQuizzes,
    totalPages,
    paginatedQuizzes,
  } = useQuizzes();

  const activeGrade = grades.find((g) => g.id === filterGradeId) ?? null;
  const quizToDelete = deleteConfirm.id
    ? quizzes.find((q) => q.id === deleteConfirm.id)
    : null;

  const renderStatusBadge = (status: string, publishAt?: string | null) => {
    const colors = {
      DRAFT: "bg-gray-200/80 text-gray-700",
      SCHEDULED: "bg-[#FFC43D]/25 text-amber-900",
      PUBLISHED: "bg-[#06D6A0]/15 text-emerald-800",
    };

    let label =
      status === "DRAFT" ? "مسودة" : status === "SCHEDULED" ? "مجدول" : "منشور";

    if (status === "SCHEDULED" && publishAt) {
      label = getTimeRemaining(new Date(publishAt));
    }

    return (
      <span
        className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${colors[status as keyof typeof colors] || colors.DRAFT}`}
      >
        {label}
      </span>
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex justify-between items-center">
          <div className="space-y-2">
            <div className="h-8 bg-gray-200 rounded-xl w-48" />
            <div className="h-4 bg-gray-200 rounded-xl w-64" />
          </div>
          <div className="h-12 bg-gray-200 rounded-xl w-44" />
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
        title="إدارة الاختبارات"
        description="إضافة وتعديل الاختبارات التفاعلية ونماذج Google Forms مجمّعة حسب المراحل"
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

            <div className="hidden sm:flex flex-wrap items-center gap-2.5">
              <Link
                href="/admin/quizzes/new"
                className="px-5 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold hover:shadow-lg transition-all flex items-center gap-2"
              >
                <Sparkles className="w-5 h-5" />
                <span>إنشاء اختبار تفاعلي</span>
              </Link>
              <button
                type="button"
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

      <MasterDetailLayout
        activeScopeLabel={activeGrade?.name || "جميع المراحل"}
        rail={
          <GradeNavigationRail
            grades={grades}
            selectedGradeId={filterGradeId}
            onSelectGrade={setFilterGradeId}
            getCount={getGradeCount}
            totalCount={quizzes.length}
            pinnedIds={pinnedIds}
            onTogglePin={togglePin}
          />
        }
      >
        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-5">
          {/* Active Scope Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
            <div className="flex items-center gap-3 min-w-0">
              {activeGrade && (
                <button
                  type="button"
                  onClick={() => setFilterGradeId("")}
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
                  backgroundColor: activeGrade?.color || "#1B9AAA",
                }}
              >
                <ClipboardList className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-extrabold text-[#1A1A1A] truncate">
                  {activeGrade ? activeGrade.name : "جميع الاختبارات"}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  عرض {filteredQuizzes.length} اختبار
                  {activeGrade ? ` • ${activeGrade.stage}` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {pendingQuizzesCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterPendingOnly(!filterPendingOnly)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border inline-flex items-center gap-1.5 transition-colors ${
                    filterPendingOnly
                      ? "bg-[#FFC43D] text-amber-950 border-[#FFC43D] shadow-2xs"
                      : "bg-[#FFC43D]/20 text-amber-900 border-[#FFC43D]/50 hover:bg-[#FFC43D]/35"
                  }`}
                >
                  <span>بانتظار التصحيح ({pendingQuizzesCount})</span>
                </button>
              )}

              {activeGrade && (
                <button
                  type="button"
                  onClick={() => togglePin(activeGrade.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border inline-flex items-center gap-1.5 transition-colors ${
                    isPinned(activeGrade.id)
                      ? "bg-[#FFC43D]/25 text-amber-900 border-[#FFC43D]/50 hover:bg-[#FFC43D]/40"
                      : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  <Pin
                    className={`w-3.5 h-3.5 ${
                      isPinned(activeGrade.id) ? "fill-current" : ""
                    }`}
                  />
                  <span>
                    {isPinned(activeGrade.id) ? "مثبتة بالأعلى" : "تثبيت الصف"}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Compact 2-Line Filter Toolbar */}
          <div className="space-y-3">
            {/* Line 1: Search + Publish Status Pills */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="ابحث باسم الاختبار أو الوصف..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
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
                    onClick={() => setFilterStatus(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition-all ${
                      filterStatus === key
                        ? "bg-white text-[#1B9AAA] shadow-2xs"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Line 2: Mode Pills + Category + Contextual Unit Filter */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ["", "كل الأنواع"],
                    ["NATIVE", "اختبار تفاعلي"],
                    ["GOOGLE_FORM", "Google Form"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilterMode(key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all ${
                      filterMode === key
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
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  aria-label="تصفية حسب الفئة"
                  className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-extrabold text-gray-700 outline-none focus:bg-white focus:ring-2 focus:ring-[#1B9AAA]"
                >
                  <option value="">كل الفئات</option>
                  <option value="LESSON">درس</option>
                  <option value="UNIT_EXERCISE">تمارين وحدة</option>
                  <option value="EXAM">امتحان</option>
                  <option value="OTHER">أخرى</option>
                </select>

                {activeGrade && filterGradeUnits.length > 0 && (
                  <select
                    value={filterUnitId}
                    onChange={(e) => setFilterUnitId(e.target.value)}
                    aria-label="تصفية حسب الوحدة"
                    className="px-3 py-1.5 bg-[#1B9AAA]/8 border border-[#1B9AAA]/30 rounded-xl text-xs font-extrabold text-[#0f6b78] outline-none focus:bg-white focus:ring-2 focus:ring-[#1B9AAA]"
                  >
                    <option value="">
                      كل الوحدات ({filterGradeUnits.length})
                    </option>
                    {filterGradeUnits.map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {unit.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          </div>

          {/* Structured Quiz Row Cards */}
          {paginatedQuizzes.length === 0 ? (
            <div className="py-14 text-center space-y-2 rounded-2xl bg-gray-50/70 border border-dashed border-gray-200">
              <ClipboardList className="w-9 h-9 text-gray-300 mx-auto" />
              <p className="text-sm font-bold text-gray-500">
                لا توجد اختبارات مطابقة لمعايير التصفية
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {paginatedQuizzes.map((quiz) => {
                const openQuiz = () => {
                  if (quiz.mode === "GOOGLE_FORM") {
                    void handleEdit(quiz);
                  } else {
                    router.push(`/admin/quizzes/${quiz.id}/edit`);
                  }
                };

                const locationText = quiz.lesson
                  ? `${!activeGrade ? `${quiz.lesson.unit.grade.name} ‹ ` : ""}${quiz.lesson.unit.name} ‹ ${quiz.lesson.name}`
                  : quiz.unit
                    ? `${!activeGrade && quiz.unit.grade?.name ? `${quiz.unit.grade.name} ‹ ` : ""}${quiz.unit.name}`
                    : quiz.grade
                      ? quiz.grade.name
                      : "بدون مرحلة";

                return (
                  <div
                    key={quiz.id}
                    onClick={openQuiz}
                    className="group flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-gray-50/70 hover:bg-white border border-gray-200/80 hover:border-[#1B9AAA]/40 hover:shadow-xs transition-all cursor-pointer"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-extrabold text-sm sm:text-base text-[#1A1A1A] group-hover:text-[#1B9AAA] transition-colors">
                          {quiz.title}
                        </h3>

                        {quiz.mode === "GOOGLE_FORM" ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-gray-200/70 text-gray-700">
                            Google Form
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#1B9AAA]/12 text-[#1B9AAA]">
                            تفاعلي ({quiz._count?.questions ?? 0} سؤال)
                          </span>
                        )}

                        {renderStatusBadge(quiz.status, quiz.publishAt)}

                        {(quiz.pendingReviewCount ?? 0) > 0 && (
                          <Link
                            href={`/admin/quizzes/${quiz.id}/analytics?tab=grading`}
                            onClick={(e) => e.stopPropagation()}
                            className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FFC43D]/25 text-amber-950 hover:bg-[#FFC43D]/40 transition-colors"
                          >
                            {quiz.pendingReviewCount} بانتظار التصحيح
                          </Link>
                        )}
                      </div>

                      {quiz.description && (
                        <p className="text-xs text-gray-500 line-clamp-1">
                          {quiz.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1 font-bold text-gray-600">
                          <Layers className="w-3.5 h-3.5 text-[#1B9AAA]" />
                          {locationText}
                        </span>
                        <span>•</span>
                        <span className="font-semibold text-gray-600">
                          {getCategoryLabel(
                            quiz.categoryType,
                            quiz.customTitle,
                          )}
                        </span>
                        {quiz.duration && (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-gray-400" />
                              {quiz.duration} دقيقة
                            </span>
                          </>
                        )}
                        {quiz.mode !== "GOOGLE_FORM" && (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1 font-bold text-gray-600">
                              <Users className="w-3.5 h-3.5 text-[#06D6A0]" />
                              {quiz._count?.attempts ?? 0} محاولة
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Publish Quick Toggle + 4 Color-Coded Row Action Icons */}
                    <div
                      className="flex flex-wrap items-center gap-1.5 flex-shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {quiz.status !== "PUBLISHED" || !quiz.isVisible ? (
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(quiz)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[#06D6A0]/15 text-emerald-800 hover:bg-[#06D6A0] hover:text-white transition-colors"
                          title="نشر الاختبار فوراً للطلاب"
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>نشر الآن</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(quiz)}
                          className="p-2 rounded-xl bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
                          title="إيقاف النشر (تحويل لمسودة)"
                          aria-label={`إيقاف نشر ${quiz.title}`}
                        >
                          <EyeOff className="w-4 h-4" />
                        </button>
                      )}

                      {quiz.mode === "GOOGLE_FORM" ? (
                        <>
                          {toSafeHref(quiz.googleFormUrl) && (
                            <a
                              href={toSafeHref(quiz.googleFormUrl)!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 rounded-xl bg-[#FFC43D]/20 text-amber-900 hover:bg-[#FFC43D]/35 transition-colors"
                              title="معاينة النموذج"
                              aria-label={`معاينة ${quiz.title}`}
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleEdit(quiz)}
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
                            className="p-2 rounded-xl bg-[#FFC43D]/20 text-amber-900 hover:bg-[#FFC43D]/35 transition-colors"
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
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-bold text-gray-500">
                صفحة {currentPage} من {totalPages} ({filteredQuizzes.length}{" "}
                اختبار)
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-extrabold text-gray-700 disabled:opacity-40 hover:bg-gray-50 transition-colors"
                >
                  السابق
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage(Math.min(totalPages, currentPage + 1))
                  }
                  disabled={currentPage === totalPages}
                  className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-extrabold text-gray-700 disabled:opacity-40 hover:bg-gray-50 transition-colors"
                >
                  التالي
                </button>
              </div>
            </div>
          )}
        </section>
      </MasterDetailLayout>

      {/* Google Form Modal */}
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

      {/* Unified Delete Confirmation Dialog */}
      {deleteConfirm.show && quizToDelete && (
        <ConfirmDeleteDialog
          title="حذف الاختبار نهائياً؟"
          description="سيتم حذف هذا الاختبار وجميع أسئلته ونتائج الطلاب المرتبطة به نهائياً ولا يمكن التراجع عن هذا الإجراء."
          details={[
            { label: "الاختبار", value: quizToDelete.title },
            {
              label: "النوع",
              value:
                quizToDelete.mode === "GOOGLE_FORM"
                  ? "Google Form"
                  : "اختبار تفاعلي",
            },
          ]}
          confirmLabel="احذف الاختبار"
          isDeleting={isDeleting}
          onConfirm={handleDelete}
          onCancel={() => setDeleteConfirm({ show: false, id: null })}
        />
      )}
    </div>
  );
}
