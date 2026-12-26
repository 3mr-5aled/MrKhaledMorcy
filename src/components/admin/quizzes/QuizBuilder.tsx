"use client";

import QuickActionsDropdown, {
  type QuickActionItem,
} from "@/components/admin/QuickActionsDropdown";
import ConfirmDeleteDialog from "@/components/admin/participants/ConfirmDeleteDialog";
import JsonImportModal from "@/components/admin/quizzes/JsonImportModal";
import QuizPreviewShell from "@/components/admin/quizzes/QuizPreviewShell";
import SectionEditor from "@/components/admin/quizzes/SectionEditor";
import {
  createEmptySection,
  useQuizBuilder,
} from "@/hooks/useQuizBuilder";
import { getTimeRemaining, toUTC } from "@/lib/dateUtils";
import type {
  NativeQuizDTO,
  QuizCategoryType,
  QuizPublishStatus,
  ResultVisibility,
} from "@/types/quiz";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Check,
  Copy,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Sparkles,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

interface QuizBuilderProps {
  quizId?: string;
}

export default function QuizBuilder({ quizId }: QuizBuilderProps) {
  const {
    settings,
    setSettings,
    sections,
    setSections,
    grades,
    units,
    lessons,
    isLoading,
    isSaving,
    isDeleting,
    isRegrading,
    isCreatingUnit,
    isCreatingLesson,
    hasUnsavedChanges,
    copiedLink,
    attemptsCount,
    needsRegrade,
    showJsonModal,
    setShowJsonModal,
    activeTab,
    setActiveTab,
    totalPoints,
    totalQuestions,
    missingImagesCount,
    handleGradeChange,
    handleUnitChange,
    createQuickUnit,
    createQuickLesson,
    applyJsonImport,
    uploadImage,
    handleSave,
    handlePublishNow,
    handleUnpublish,
    handleRegrade,
    handleDeleteQuiz,
    handleCopyLink,
  } = useQuizBuilder(quizId);

  const [showLivePreview, setShowLivePreview] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showQuickUnit, setShowQuickUnit] = useState(false);
  const [newUnitName, setNewUnitName] = useState("");
  const [showQuickLesson, setShowQuickLesson] = useState(false);
  const [newLessonName, setNewLessonName] = useState("");

  const handleSubmitQuickUnit = async () => {
    const ok = await createQuickUnit(newUnitName);
    if (ok) {
      setNewUnitName("");
      setShowQuickUnit(false);
    }
  };

  const handleSubmitQuickLesson = async () => {
    const ok = await createQuickLesson(newLessonName);
    if (ok) {
      setNewLessonName("");
      setShowQuickLesson(false);
    }
  };

  const livePreviewQuiz: NativeQuizDTO = useMemo(
    () => ({
      id: quizId || "draft-preview",
      title: settings.title.trim() || "معاينة اختبار بدون عنوان",
      description: settings.description.trim() || null,
      mode: "NATIVE",
      googleFormUrl: null,
      lessonId: settings.lessonId || null,
      unitId: settings.unitId || null,
      gradeId: settings.gradeId || null,
      categoryType: settings.categoryType,
      customTitle: settings.customTitle || null,
      duration: settings.duration ? parseInt(settings.duration, 10) || null : null,
      order: settings.order,
      resultVisibility: settings.resultVisibility,
      maxAttempts: settings.maxAttempts,
      shuffleQuestions: settings.shuffleQuestions,
      shuffleOptions: settings.shuffleOptions,
      totalPoints,
      publishAt: settings.publishAt || null,
      status: settings.status,
      isVisible: settings.isVisible,
      sections,
    }),
    [quizId, settings, sections, totalPoints],
  );

  const renderStatusBadge = () => {
    if (settings.status === "PUBLISHED") {
      return settings.isVisible ? (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#06D6A0]/15 text-emerald-800">
          منشور
        </span>
      ) : (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-700">
          منشور (مخفي)
        </span>
      );
    }

    if (settings.status === "SCHEDULED") {
      const utcDate = settings.publishAt ? toUTC(settings.publishAt) : null;
      const remaining = utcDate ? getTimeRemaining(utcDate) : "";
      return (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFC43D]/20 text-amber-800">
          مجدول{remaining ? ` (${remaining})` : ""}
        </span>
      );
    }

    return (
      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-600">
        مسودة (غير منشور)
      </span>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-[#1B9AAA]" />
      </div>
    );
  }

  const mobileQuickItems: QuickActionItem[] = [
    ...(settings.status !== "PUBLISHED" || !settings.isVisible
      ? [
          {
            key: "publish",
            label: "نشر الآن",
            icon: <Globe className="w-4 h-4" />,
            onClick: handlePublishNow,
            disabled: isSaving,
            tone: "success" as const,
          },
        ]
      : [
          {
            key: "unpublish",
            label: "إيقاف النشر (تحويل لمسودة)",
            icon: <EyeOff className="w-4 h-4" />,
            onClick: handleUnpublish,
            disabled: isSaving,
          },
        ]),
    {
      key: "preview",
      label: "معاينة الاختبار",
      icon: <Eye className="w-4 h-4" />,
      onClick: () => setShowLivePreview(true),
    },
    {
      key: "save",
      label: hasUnsavedChanges ? "حفظ التعديلات *" : "حفظ التعديلات",
      icon: <Save className="w-4 h-4" />,
      onClick: () => handleSave(),
      disabled: isSaving,
      tone: "primary",
    },
    {
      key: "import",
      label: "استيراد JSON (Gemini)",
      icon: <Sparkles className="w-4 h-4" />,
      onClick: () => setShowJsonModal(true),
    },
    ...(quizId
      ? [
          {
            key: "copy",
            label: copiedLink ? "تم نسخ الرابط ✓" : "نسخ رابط الاختبار",
            icon: copiedLink ? (
              <Check className="w-4 h-4 text-[#06D6A0]" />
            ) : (
              <Copy className="w-4 h-4" />
            ),
            onClick: handleCopyLink,
          },
          {
            key: "analytics",
            label: "التحليلات والتصحيح",
            icon: <BarChart3 className="w-4 h-4" />,
            href: `/admin/quizzes/${quizId}/analytics`,
          },
          {
            key: "export",
            label: "استخراج البيانات (Excel)",
            icon: <FileSpreadsheet className="w-4 h-4" />,
            href: `/api/quizzes/${quizId}/export`,
            download: true,
          },
          {
            key: "delete",
            label: "حذف الاختبار",
            icon: <Trash2 className="w-4 h-4" />,
            onClick: () => setShowDeleteConfirm(true),
            tone: "danger" as const,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6 pb-16">
      {/* Top Action Bar */}
      <div className="bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-gray-100 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/admin/quizzes"
            className="p-2.5 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 flex-shrink-0"
          >
            <ArrowRight className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-2xl font-bold text-gray-900">
                {quizId ? "تعديل الاختبار التفاعلي" : "إنشاء اختبار تفاعلي جديد"}
              </h1>
              {renderStatusBadge()}
              {hasUnsavedChanges && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  <span>تعديلات غير محفوظة — اضغط حفظ</span>
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-gray-500">
              {totalQuestions} سؤال • {totalPoints} درجة
              {attemptsCount > 0 && ` • ${attemptsCount} محاولة مسجلة`}
            </p>
          </div>
        </div>

        {/* Mobile Compact Actions */}
        <div className="flex md:hidden items-center gap-2 w-full justify-between pt-2 border-t border-gray-100">
          {settings.status !== "PUBLISHED" || !settings.isVisible ? (
            <button
              type="button"
              disabled={isSaving}
              onClick={handlePublishNow}
              className="flex-1 py-2.5 px-4 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Globe className="w-4 h-4" />
              )}
              <span>نشر الآن</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSave()}
              className="flex-1 py-2.5 px-4 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>حفظ</span>
            </button>
          )}
          <QuickActionsDropdown label="خيارات سريعة" items={mobileQuickItems} />
        </div>

        {/* Desktop Full Action Bar */}
        <div className="hidden md:flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowLivePreview(true)}
            className="px-4 py-2.5 bg-[#FFC43D]/20 text-amber-900 border border-[#FFC43D]/50 rounded-xl text-sm font-bold hover:bg-[#FFC43D]/35 flex items-center gap-2 transition-colors"
          >
            <Eye className="w-4 h-4" />
            <span>معاينة</span>
          </button>
          {quizId && (
            <>
              <button
                type="button"
                onClick={handleCopyLink}
                className={`px-4 py-2.5 rounded-xl text-sm font-bold border flex items-center gap-2 transition-colors ${
                  copiedLink
                    ? "bg-[#06D6A0]/15 text-emerald-800 border-[#06D6A0]/40"
                    : "bg-[#EF476F]/10 text-[#EF476F] border-[#EF476F]/30 hover:bg-[#EF476F]/20"
                }`}
              >
                {copiedLink ? (
                  <Check className="w-4 h-4 text-[#06D6A0]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedLink ? "تم النسخ" : "نسخ الرابط"}</span>
              </button>
              <Link
                href={`/admin/quizzes/${quizId}/analytics`}
                className="px-4 py-2.5 bg-[#06D6A0]/15 text-emerald-800 border border-[#06D6A0]/40 rounded-xl text-sm font-bold hover:bg-[#06D6A0]/25 flex items-center gap-2 transition-colors"
              >
                <BarChart3 className="w-4 h-4" />
                <span>التحليلات والتصحيح</span>
              </Link>
              <a
                href={`/api/quizzes/${quizId}/export`}
                className="px-4 py-2.5 bg-gray-100 text-gray-800 border border-gray-300 rounded-xl text-sm font-bold hover:bg-gray-200 flex items-center gap-2 transition-colors"
                title="تصدير نتائج الطلاب إلى Excel"
              >
                <FileSpreadsheet className="w-4 h-4 text-gray-600" />
                <span>تصدير Excel</span>
              </a>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowJsonModal(true)}
            className="px-4 py-2.5 bg-[#1B9AAA]/12 text-[#1B9AAA] border border-[#1B9AAA]/30 rounded-xl text-sm font-bold hover:bg-[#1B9AAA]/20 flex items-center gap-2 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            <span>استيراد JSON (Gemini)</span>
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave()}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 disabled:opacity-60 ${
              hasUnsavedChanges
                ? "bg-[#1B9AAA] text-white shadow-md ring-2 ring-[#FFC43D] hover:bg-[#168190]"
                : "border-2 border-[#1B9AAA] text-[#1B9AAA] hover:bg-[#1B9AAA]/5"
            }`}
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{hasUnsavedChanges ? "حفظ التعديلات *" : "حفظ"}</span>
          </button>
          {settings.status !== "PUBLISHED" || !settings.isVisible ? (
            <button
              type="button"
              disabled={isSaving}
              onClick={handlePublishNow}
              className="px-5 py-2.5 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl text-sm font-bold hover:shadow-lg transition-all flex items-center gap-2 disabled:opacity-60"
            >
              <Globe className="w-4 h-4" />
              <span>نشر الآن</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleUnpublish}
              className="px-4 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-bold hover:bg-gray-200 transition-all flex items-center gap-2 disabled:opacity-60"
            >
              <EyeOff className="w-4 h-4" />
              <span>إيقاف النشر</span>
            </button>
          )}
        </div>
      </div>

      {/* Banners */}
      {needsRegrade && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-amber-900">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
            <div className="text-sm">
              <strong>تم تعديل إجابات أو درجات في اختبار به محاولات سابقة.</strong>{" "}
              يمكنك إعادة تصحيح الأسئلة الأوتوماتيك الآن دون المساس بدرجات المقالي اليدوية.
            </div>
          </div>
          <button
            type="button"
            disabled={isRegrading}
            onClick={handleRegrade}
            className="px-4 py-2 bg-amber-600 text-white rounded-xl text-sm font-bold hover:bg-amber-700 flex items-center gap-2"
          >
            <RefreshCw
              className={`w-4 h-4 ${isRegrading ? "animate-spin" : ""}`}
            />
            <span>إعادة تصحيح المحاولات</span>
          </button>
        </div>
      )}

      {missingImagesCount > 0 && (
        <div className="bg-[#FFC43D]/15 border border-[#FFC43D]/40 rounded-2xl p-4 text-sm text-amber-900 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <span>
            يوجد <strong>{missingImagesCount}</strong> عنصر (سؤال أو قطعة) معلّم بأنه يحتاج صورة من الكتاب.
          </span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 bg-white p-1.5 rounded-2xl border border-gray-200 w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setActiveTab("questions")}
          className={`flex-1 sm:flex-initial px-4 sm:px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
            activeTab === "questions"
              ? "bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white shadow"
              : "text-gray-600 hover:bg-gray-50"
          }`}
        >
          الأسئلة والأقسام ({totalQuestions})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className={`flex-1 sm:flex-initial px-4 sm:px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-1.5 ${
            activeTab === "settings"
              ? "bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white shadow"
              : "text-gray-600 hover:bg-gray-50"
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>إعدادات الاختبار والنشر</span>
        </button>
      </div>

      {/* Settings Tab */}
      {activeTab === "settings" && (
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-bold text-gray-700 mb-1.5">
                عنوان الاختبار *
              </label>
              <input
                type="text"
                value={settings.title}
                onChange={(e) =>
                  setSettings({ ...settings, title: e.target.value })
                }
                placeholder="مثال: اختبار الوحدة الأولى - أولى ثانوي"
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-bold text-gray-700 mb-1.5">
                وصف / تعليمات للطلاب (اختياري)
              </label>
              <textarea
                rows={2}
                value={settings.description}
                onChange={(e) =>
                  setSettings({ ...settings, description: e.target.value })
                }
                placeholder="اقرأ الأسئلة جيداً قبل التسليم..."
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1.5">
                المرحلة الدراسية *
              </label>
              <select
                value={settings.gradeId}
                onChange={(e) => {
                  setShowQuickUnit(false);
                  setShowQuickLesson(false);
                  handleGradeChange(e.target.value);
                }}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none"
              >
                <option value="">اختر المرحلة</option>
                {grades.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-bold text-gray-700">
                  الوحدة (اختياري)
                </label>
                {settings.gradeId && (
                  <button
                    type="button"
                    onClick={() => setShowQuickUnit((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1B9AAA] hover:text-[#06D6A0] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{showQuickUnit ? "إغلاق" : "وحدة جديدة"}</span>
                  </button>
                )}
              </div>
              <select
                value={settings.unitId}
                onChange={(e) => {
                  setShowQuickLesson(false);
                  handleUnitChange(e.target.value);
                }}
                disabled={!settings.gradeId}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none disabled:bg-gray-50"
              >
                <option value="">كل الوحدات</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              {showQuickUnit && settings.gradeId && (
                <div className="mt-2 p-2.5 rounded-xl bg-[#1B9AAA]/5 border border-[#1B9AAA]/25 flex items-center gap-2">
                  <input
                    type="text"
                    value={newUnitName}
                    onChange={(e) => setNewUnitName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSubmitQuickUnit();
                      }
                    }}
                    placeholder="اسم الوحدة الجديدة (مثال: Unit 1)..."
                    className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-[#1B9AAA]"
                  />
                  <button
                    type="button"
                    disabled={isCreatingUnit || !newUnitName.trim()}
                    onClick={handleSubmitQuickUnit}
                    className="px-3.5 py-2 bg-[#1B9AAA] text-white rounded-lg text-xs font-bold hover:bg-[#168190] disabled:opacity-50 flex items-center gap-1"
                  >
                    {isCreatingUnit ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <span>إنشاء</span>
                    )}
                  </button>
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-bold text-gray-700">
                  الدرس (اختياري)
                </label>
                {settings.unitId && (
                  <button
                    type="button"
                    onClick={() => setShowQuickLesson((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1B9AAA] hover:text-[#06D6A0] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{showQuickLesson ? "إغلاق" : "درس جديد"}</span>
                  </button>
                )}
              </div>
              <select
                value={settings.lessonId}
                onChange={(e) =>
                  setSettings({ ...settings, lessonId: e.target.value })
                }
                disabled={!settings.unitId}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none disabled:bg-gray-50"
              >
                <option value="">اختبار على الوحدة بالكامل</option>
                {lessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              {showQuickLesson && settings.unitId && (
                <div className="mt-2 p-2.5 rounded-xl bg-[#1B9AAA]/5 border border-[#1B9AAA]/25 flex items-center gap-2">
                  <input
                    type="text"
                    value={newLessonName}
                    onChange={(e) => setNewLessonName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSubmitQuickLesson();
                      }
                    }}
                    placeholder="اسم الدرس الجديد (مثال: Lesson 1)..."
                    className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-[#1B9AAA]"
                  />
                  <button
                    type="button"
                    disabled={isCreatingLesson || !newLessonName.trim()}
                    onClick={handleSubmitQuickLesson}
                    className="px-3.5 py-2 bg-[#1B9AAA] text-white rounded-lg text-xs font-bold hover:bg-[#168190] disabled:opacity-50 flex items-center gap-1"
                  >
                    {isCreatingLesson ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <span>إنشاء</span>
                    )}
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1.5">
                الفئة
              </label>
              <select
                value={settings.categoryType}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    categoryType: e.target.value as QuizCategoryType,
                  })
                }
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none"
              >
                <option value="LESSON">درس</option>
                <option value="UNIT_EXERCISE">تمارين وحدة</option>
                <option value="EXAM">امتحان</option>
                <option value="OTHER">أخرى</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1.5">
                مدة الامتحان بالدقائق (اتركه فارغاً للوقت المفتوح)
              </label>
              <input
                type="number"
                min={1}
                value={settings.duration}
                onChange={(e) =>
                  setSettings({ ...settings, duration: e.target.value })
                }
                placeholder="مثال: 30"
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1.5">
                الحد الأقصى للمحاولات (0 = غير محدود)
              </label>
              <input
                type="number"
                min={0}
                value={settings.maxAttempts}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    maxAttempts: Math.max(0, parseInt(e.target.value, 10) || 0),
                  })
                }
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1.5">
                إظهار النتيجة والإجابات للطلاب
              </label>
              <select
                value={settings.resultVisibility}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    resultVisibility: e.target.value as ResultVisibility,
                  })
                }
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none"
              >
                <option value="IMMEDIATE_WITH_ANSWERS">
                  عرض الدرجة + الإجابات الصحيحة فوراً
                </option>
                <option value="IMMEDIATE_SCORE_ONLY">
                  عرض الدرجة فقط وإخفاء الإجابات الصحيحة
                </option>
                <option value="AFTER_MANUAL_RELEASE">
                  إخفاء الدرجة والإجابات حتى اعتماد المستر
                </option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1.5">
                حالة النشر
              </label>
              <select
                value={settings.status}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    status: e.target.value as QuizPublishStatus,
                  })
                }
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none"
              >
                <option value="DRAFT">مسودة</option>
                <option value="SCHEDULED">مجدول</option>
                <option value="PUBLISHED">منشور الآن</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1.5">
                موعد النشر التلقائي (توقيت مصر — اختياري)
              </label>
              <input
                type="datetime-local"
                value={settings.publishAt}
                onChange={(e) => {
                  const val = e.target.value;
                  setSettings((prev) => ({
                    ...prev,
                    publishAt: val,
                    status: val
                      ? "SCHEDULED"
                      : prev.status === "SCHEDULED"
                        ? "DRAFT"
                        : prev.status,
                  }));
                }}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-2 border-t border-gray-100">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.shuffleQuestions}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    shuffleQuestions: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-[#1B9AAA]"
              />
              <span className="text-sm font-semibold text-gray-700">
                ترتيب عشوائي للأسئلة داخل كل قسم
              </span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.shuffleOptions}
                onChange={(e) =>
                  setSettings({ ...settings, shuffleOptions: e.target.checked })
                }
                className="w-4 h-4 accent-[#1B9AAA]"
              />
              <span className="text-sm font-semibold text-gray-700">
                ترتيب عشوائي للاختيارات
              </span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.isVisible}
                onChange={(e) =>
                  setSettings({ ...settings, isVisible: e.target.checked })
                }
                className="w-4 h-4 accent-[#1B9AAA]"
              />
              <span className="text-sm font-semibold text-gray-700">
                مرئي للطلاب عند النشر
              </span>
            </label>
          </div>

          {quizId && (
            <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#EF476F]">حذف الاختبار</p>
                <p className="text-xs text-gray-500">
                  يحذف الاختبار وأسئلته وجميع محاولات الطلاب المرتبطة به نهائياً
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EF476F]/12 text-[#EF476F] hover:bg-[#EF476F] hover:text-white text-sm font-bold transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>حذف الاختبار</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Questions Tab */}
      {activeTab === "questions" && (
        <div className="space-y-6">
          {sections.map((sec, sIdx) => (
            <SectionEditor
              key={sec.id || `sec-${sIdx}`}
              section={sec}
              index={sIdx}
              totalSections={sections.length}
              hasAttempts={attemptsCount > 0}
              onChange={(updated) => {
                const next = [...sections];
                next[sIdx] = updated;
                setSections(next);
              }}
              onDelete={() =>
                setSections(sections.filter((_, i) => i !== sIdx))
              }
              onUploadImage={uploadImage}
            />
          ))}

          <button
            type="button"
            onClick={() =>
              setSections([...sections, createEmptySection(sections.length)])
            }
            className="w-full py-4 bg-white border-2 border-dashed border-[#1B9AAA]/50 rounded-3xl text-[#1B9AAA] font-bold hover:bg-[#1B9AAA]/5 transition-all flex items-center justify-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span>إضافة قسم جديد (مثلاً لقطعة فهم جديدة)</span>
          </button>
        </div>
      )}

      {showJsonModal && (
        <JsonImportModal
          onImport={applyJsonImport}
          onClose={() => setShowJsonModal(false)}
        />
      )}

      {showLivePreview && (
        <QuizPreviewShell
          quiz={livePreviewQuiz}
          hasUnsavedChanges={hasUnsavedChanges}
          onClose={() => setShowLivePreview(false)}
        />
      )}

      {showDeleteConfirm && (
        <ConfirmDeleteDialog
          title="حذف الاختبار نهائياً؟"
          description="سيتم حذف هذا الاختبار وجميع أسئلته ونتائج ومحاولات الطلاب المرتبطة به نهائياً، ولا يمكن التراجع عن هذا الإجراء."
          details={[
            {
              label: "الاختبار",
              value: settings.title.trim() || "اختبار بدون عنوان",
            },
            { label: "عدد الأسئلة", value: `${totalQuestions} سؤال` },
            { label: "المحاولات المسجلة", value: `${attemptsCount} محاولة` },
          ]}
          confirmLabel="احذف الاختبار"
          isDeleting={isDeleting}
          onConfirm={handleDeleteQuiz}
          onCancel={() => setShowDeleteConfirm(false)}
        />
      )}
    </div>
  );
}
