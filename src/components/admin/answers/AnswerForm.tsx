"use client";

import ConfirmDeleteDialog from "@/components/admin/participants/ConfirmDeleteDialog";
import { StudentAnswerPreviewModal } from "@/components/admin/answers/StudentAnswerPreviewModal";
import { useAnswerEditor } from "@/hooks/useAnswerEditor";
import { getTimeRemaining } from "@/lib/dateUtils";
import showToast from "@/lib/toast";
import { openSafeExternalUrl } from "@/lib/urlSafety";
import type { AnswerType, CategoryType } from "@/types/entities";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileEdit,
  FileText,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  PlayCircle,
  Save,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import React, { useState } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

interface AnswerFormProps {
  answerId?: string;
}

const ANSWER_TYPES: ReadonlyArray<{
  key: AnswerType;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
  iconClass: string;
}> = [
  {
    key: "PDF",
    label: "ملف PDF",
    hint: "حتى 10MB",
    icon: FileText,
    activeClass: "border-[#EF476F] bg-[#EF476F]/8 text-[#EF476F]",
    iconClass: "bg-[#EF476F]/12 text-[#EF476F]",
  },
  {
    key: "IMAGE",
    label: "صور متعددة",
    hint: "JPG / PNG / WEBP",
    icon: ImageIcon,
    activeClass: "border-[#1B9AAA] bg-[#1B9AAA]/8 text-[#1B9AAA]",
    iconClass: "bg-[#1B9AAA]/12 text-[#1B9AAA]",
  },
  {
    key: "YOUTUBE",
    label: "فيديو يوتيوب",
    hint: "رابط شرح",
    icon: PlayCircle,
    activeClass: "border-[#FFC43D] bg-[#FFC43D]/15 text-amber-800",
    iconClass: "bg-[#FFC43D]/25 text-amber-700",
  },
  {
    key: "EXTERNAL_LINK",
    label: "رابط خارجي",
    hint: "Drive / موقع",
    icon: Link2,
    activeClass: "border-[#06D6A0] bg-[#06D6A0]/10 text-emerald-700",
    iconClass: "bg-[#06D6A0]/15 text-emerald-700",
  },
];

const CATEGORY_TYPES: ReadonlyArray<{ key: CategoryType; label: string }> = [
  { key: "LESSON", label: "إجابة درس" },
  { key: "UNIT_EXERCISE", label: "تمارين على الوحدة" },
  { key: "EXAM", label: "امتحان" },
  { key: "OTHER", label: "أخرى (مخصص)" },
];

const STATUS_OPTIONS = [
  {
    key: "DRAFT" as const,
    label: "مسودة",
    sub: "غير ظاهر للطلاب",
    icon: FileEdit,
    activeClass: "border-gray-400 bg-gray-100 text-gray-900",
  },
  {
    key: "SCHEDULED" as const,
    label: "مجدول",
    sub: "نشر تلقائي بالموعد",
    icon: CalendarClock,
    activeClass: "border-[#FFC43D] bg-[#FFC43D]/20 text-amber-900",
  },
  {
    key: "PUBLISHED" as const,
    label: "منشور",
    sub: "متاح للطلاب الآن",
    icon: Globe,
    activeClass: "border-[#06D6A0] bg-[#06D6A0]/15 text-emerald-800",
  },
];

function UploadedThumbnail({
  thumbnail,
  fullImage,
  alt,
}: {
  thumbnail?: string;
  fullImage: string;
  alt: string;
}) {
  const [src, setSrc] = useState(thumbnail || fullImage);

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes="(max-width: 640px) 50vw, 220px"
      className="object-cover"
      onError={() => {
        if (src !== fullImage) {
          setSrc(fullImage);
        }
      }}
    />
  );
}

export default function AnswerForm({ answerId }: AnswerFormProps) {
  const {
    editingAnswer,
    grades,
    units,
    lessons,
    formData,
    setFormData,
    selectedGrade,
    selectedUnit,
    isLoading,
    isSaving,
    isDeleting,
    uploadProgress,
    copiedLink,
    getYouTubeEmbedUrl,
    handleGradeChange: onGradeChange,
    handleUnitChange: onUnitChange,
    handleFileUpload: onFileUpload,
    handleSubmit: onSubmit,
    handlePublishNow,
    handleUnpublish,
    handleCopyLink,
    handleDeleteAnswer,
  } = useAnswerEditor(answerId);

  const [imageLightbox, setImageLightbox] = useState<{
    show: boolean;
    imagePath: string;
  }>({ show: false, imagePath: "" });
  const [showPreview, setShowPreview] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-[#1B9AAA]" />
      </div>
    );
  }

  const isExternalType =
    formData.type === "EXTERNAL_LINK" || formData.type === "DRIVE";
  const uploadDisabled = !selectedGrade || !selectedUnit || uploadProgress > 0;
  const selectedGradeName = grades.find((g) => g.id === selectedGrade)?.name;
  const selectedUnitName = units.find((u) => u.id === selectedUnit)?.name;
  const selectedLessonName = lessons.find((l) => l.id === formData.lessonId)?.name;

  const renderStatusBadge = () => {
    if (formData.status === "PUBLISHED") {
      return formData.isVisible ? (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#06D6A0]/15 text-emerald-800">
          منشور
        </span>
      ) : (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-gray-100 text-gray-700">
          منشور (مخفي)
        </span>
      );
    }
    if (formData.status === "SCHEDULED") {
      const remaining = formData.publishAt
        ? getTimeRemaining(formData.publishAt)
        : "";
      return (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#FFC43D]/25 text-amber-900">
          مجدول{remaining ? ` (${remaining})` : ""}
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-gray-100 text-gray-600">
        مسودة (غير منشور)
      </span>
    );
  };

  const handleRemovePdf = async () => {
    const isSavedOnServer = editingAnswer?.url === formData.url;
    if (isSavedOnServer) {
      setFormData((prev) => ({ ...prev, url: "" }));
      showToast.success("تم إزالة الملف (سيُحذف نهائياً عند حفظ التعديلات)");
      return;
    }

    try {
      const response = await fetch(
        `/api/upload?path=${encodeURIComponent(formData.url)}`,
        { method: "DELETE" },
      );

      if (!response.ok) {
        throw new Error("فشل حذف الملف");
      }

      setFormData((prev) => ({ ...prev, url: "" }));
      showToast.success("تم حذف الملف بنجاح");
    } catch (error) {
      console.error("Error deleting file:", error);
      showToast.error("حدث خطأ أثناء حذف الملف");
    }
  };

  const handleRemoveImage = async (imagePath: string, index: number) => {
    const isSavedOnServer = Boolean(editingAnswer?.images?.includes(imagePath));
    if (isSavedOnServer) {
      setFormData((prev) => ({
        ...prev,
        images: prev.images.filter((_, i) => i !== index),
        thumbnails: prev.thumbnails.filter((_, i) => i !== index),
      }));
      showToast.success("تم إزالة الصورة (ستُحذف نهائياً عند حفظ التعديلات)");
      return;
    }

    try {
      const response = await fetch(
        `/api/upload?path=${encodeURIComponent(imagePath)}`,
        { method: "DELETE" },
      );

      if (!response.ok) {
        throw new Error("فشل حذف الصورة");
      }

      setFormData((prev) => ({
        ...prev,
        images: prev.images.filter((_, i) => i !== index),
        thumbnails: prev.thumbnails.filter((_, i) => i !== index),
      }));
      showToast.success("تم حذف الصورة بنجاح");
    } catch (error) {
      console.error("Error deleting image:", error);
      showToast.error("حدث خطأ أثناء حذف الصورة");
    }
  };

  return (
    <>
      <div className="max-w-4xl mx-auto space-y-5 pb-16">
        {/* Top Action Bar (color-coded actions matching QuizBuilder) */}
        <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-sm border border-gray-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/admin/answers"
              className="p-2.5 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 flex-shrink-0 transition-colors"
              aria-label="العودة إلى قائمة الإجابات"
            >
              <ArrowRight className="w-5 h-5" />
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold text-[#1A1A1A]">
                  {answerId ? "تعديل الإجابة" : "إضافة إجابة جديدة"}
                </h1>
                {renderStatusBadge()}
              </div>
              {formData.title.trim() && (
                <p className="text-xs sm:text-sm text-gray-500 truncate mt-0.5">
                  {formData.title}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Student-View Live Preview Popup Button */}
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="px-4 py-2.5 bg-[#FFC43D]/20 text-amber-900 border border-[#FFC43D]/50 rounded-xl text-sm font-bold hover:bg-[#FFC43D]/35 inline-flex items-center gap-2 transition-colors"
            >
              <Eye className="w-4 h-4" />
              <span>معاينة</span>
            </button>

            {answerId && (
              <button
                type="button"
                onClick={handleCopyLink}
                className={`px-4 py-2.5 rounded-xl text-sm font-bold border inline-flex items-center gap-2 transition-colors ${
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
            )}

            <button
              type="submit"
              form="answer-editor-form"
              disabled={isSaving}
              className="px-5 py-2.5 border-2 border-[#1B9AAA] text-[#1B9AAA] rounded-xl text-sm font-bold hover:bg-[#1B9AAA]/5 inline-flex items-center gap-2 transition-all disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{answerId ? "حفظ التعديلات" : "حفظ"}</span>
            </button>

            {formData.status !== "PUBLISHED" || !formData.isVisible ? (
              <button
                type="button"
                disabled={isSaving}
                onClick={handlePublishNow}
                className="px-5 py-2.5 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl text-sm font-bold hover:shadow-lg transition-all inline-flex items-center gap-2 disabled:opacity-60"
              >
                <Globe className="w-4 h-4" />
                <span>نشر الآن</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isSaving}
                onClick={handleUnpublish}
                className="px-4 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-bold hover:bg-gray-200 transition-all inline-flex items-center gap-2 disabled:opacity-60"
              >
                <EyeOff className="w-4 h-4" />
                <span>إيقاف النشر</span>
              </button>
            )}
          </div>
        </div>

        {/* 4-Step Structured Form */}
        <form
          id="answer-editor-form"
          onSubmit={onSubmit}
          className="space-y-5"
        >
          {/* Step 1: Basics */}
          <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-gray-100">
              <span className="w-8 h-8 rounded-full bg-[#1B9AAA] text-white font-extrabold text-sm flex items-center justify-center flex-shrink-0">
                1
              </span>
              <div>
                <h2 className="font-extrabold text-[#1A1A1A] text-base">
                  البيانات الأساسية
                </h2>
                <p className="text-xs text-gray-500">
                  العنوان والوصف الذي سيراه الطالب داخل بطاقة الإجابة
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="answer-title"
                  className="block text-xs font-extrabold text-gray-700 mb-1.5"
                >
                  عنوان الإجابة *
                </label>
                <input
                  id="answer-title"
                  type="text"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="مثال: إجابات الدرس الأول — الوحدة الثالثة"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-semibold text-[#1A1A1A] focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="answer-description"
                  className="block text-xs font-extrabold text-gray-700 mb-1.5"
                >
                  الوصف أو ملاحظة للطالب (اختياري)
                </label>
                <textarea
                  id="answer-description"
                  rows={2}
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="أي توضيح أو تنبيه يظهر أسفل العنوان في صفحة الإجابات..."
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-sm text-[#1A1A1A] focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
                />
              </div>
            </div>
          </section>

          {/* Step 2: Curriculum & Category */}
          <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-gray-100">
              <span className="w-8 h-8 rounded-full bg-[#06D6A0] text-white font-extrabold text-sm flex items-center justify-center flex-shrink-0">
                2
              </span>
              <div>
                <h2 className="font-extrabold text-[#1A1A1A] text-base">
                  الموقع في المنهج والتصنيف
                </h2>
                <p className="text-xs text-gray-500">
                  حدد مكان الإجابة لتصل للطالب الصحيح ويتم حفظ ملفاتها في مجلدها
                </p>
              </div>
            </div>

            {/* Category Pills */}
            <div className="space-y-2">
              <span className="block text-xs font-extrabold text-gray-700">
                نوع التصنيف *
              </span>
              <div className="flex flex-wrap gap-2">
                {CATEGORY_TYPES.map((cat) => {
                  const active = formData.categoryType === cat.key;
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          categoryType: cat.key,
                        }))
                      }
                      className={`px-4 py-2.5 rounded-xl text-xs font-extrabold border-2 transition-all ${
                        active
                          ? "bg-[#06D6A0] text-white border-[#06D6A0] shadow-xs"
                          : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-white hover:border-gray-300"
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {formData.categoryType === "OTHER" && (
              <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80 space-y-1.5">
                <label
                  htmlFor="answer-custom-title"
                  className="block text-xs font-extrabold text-gray-700"
                >
                  عنوان القسم المخصص
                </label>
                <input
                  id="answer-custom-title"
                  type="text"
                  value={formData.customTitle}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      customTitle: e.target.value,
                    }))
                  }
                  placeholder="مثال: تمارين على الوحدة 1 و 2 و 3"
                  className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-[#1B9AAA] outline-none"
                />
              </div>
            )}

            {/* 3 Tinted Curriculum Selector Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200/80">
                <label
                  htmlFor="answer-grade"
                  className="flex items-center gap-1.5 text-xs font-extrabold text-gray-700 mb-2"
                >
                  <GraduationCap className="w-4 h-4 text-[#1B9AAA]" />
                  <span>المرحلة الدراسية *</span>
                </label>
                <select
                  id="answer-grade"
                  value={selectedGrade}
                  onChange={(e) => onGradeChange(e.target.value)}
                  className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-[#1A1A1A] outline-none focus:ring-2 focus:ring-[#1B9AAA]"
                  required
                >
                  <option value="">اختر المرحلة</option>
                  {grades.map((grade) => (
                    <option key={grade.id} value={grade.id}>
                      {grade.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200/80">
                <label
                  htmlFor="answer-unit"
                  className="flex items-center gap-1.5 text-xs font-extrabold text-gray-700 mb-2"
                >
                  <Layers className="w-4 h-4 text-[#06D6A0]" />
                  <span>الوحدة *</span>
                </label>
                <select
                  id="answer-unit"
                  value={selectedUnit}
                  onChange={(e) => onUnitChange(e.target.value)}
                  disabled={!selectedGrade}
                  className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-[#1A1A1A] outline-none focus:ring-2 focus:ring-[#1B9AAA] disabled:opacity-50 disabled:bg-gray-100"
                  required
                >
                  <option value="">اختر الوحدة</option>
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200/80">
                <label
                  htmlFor="answer-lesson"
                  className="flex items-center gap-1.5 text-xs font-extrabold text-gray-700 mb-2"
                >
                  <BookOpen className="w-4 h-4 text-amber-600" />
                  <span>
                    الدرس{" "}
                    {formData.categoryType === "LESSON" ? "*" : "(اختياري)"}
                  </span>
                </label>
                <select
                  id="answer-lesson"
                  value={formData.lessonId}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      lessonId: e.target.value,
                    }))
                  }
                  disabled={!selectedUnit}
                  required={formData.categoryType === "LESSON"}
                  className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-[#1A1A1A] outline-none focus:ring-2 focus:ring-[#1B9AAA] disabled:opacity-50 disabled:bg-gray-100"
                >
                  <option value="">
                    {formData.categoryType === "LESSON"
                      ? "اختر الدرس"
                      : "اختر الدرس (اختياري)"}
                  </option>
                  {lessons.map((lesson) => (
                    <option key={lesson.id} value={lesson.id}>
                      {lesson.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Step 3: Content & Type */}
          <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-gray-100">
              <span className="w-8 h-8 rounded-full bg-[#EF476F] text-white font-extrabold text-sm flex items-center justify-center flex-shrink-0">
                3
              </span>
              <div>
                <h2 className="font-extrabold text-[#1A1A1A] text-base">
                  محتوى الإجابة
                </h2>
                <p className="text-xs text-gray-500">
                  اختر صيغة الإجابة ثم ارفع الملف أو الصق الرابط
                </p>
              </div>
            </div>

            {/* 4 Visual Type Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {ANSWER_TYPES.map((item) => {
                const Icon = item.icon;
                const active =
                  formData.type === item.key ||
                  (formData.type === "DRIVE" && item.key === "EXTERNAL_LINK");
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({ ...prev, type: item.key }))
                    }
                    className={`p-3.5 rounded-2xl border-2 text-center transition-all flex flex-col items-center gap-1.5 ${
                      active
                        ? `${item.activeClass} shadow-sm`
                        : "border-gray-100 bg-gray-50/70 text-gray-600 hover:border-gray-200 hover:bg-white"
                    }`}
                  >
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        active
                          ? item.iconClass
                          : "bg-white text-gray-400 border border-gray-100"
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="text-xs font-extrabold">{item.label}</span>
                    <span className="text-[10px] font-semibold opacity-75">
                      {item.hint}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Dynamic Type Content */}
            {formData.type === "YOUTUBE" ? (
              <div className="space-y-3">
                <label
                  htmlFor="answer-youtube-url"
                  className="block text-xs font-extrabold text-gray-700"
                >
                  رابط فيديو يوتيوب *
                </label>
                <div className="relative">
                  <input
                    id="answer-youtube-url"
                    type="url"
                    dir="ltr"
                    value={formData.url}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, url: e.target.value }))
                    }
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full px-4 py-3 pl-10 bg-gray-50 border border-gray-200 rounded-2xl text-sm focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] outline-none"
                    required
                  />
                  {formData.url && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, url: "" }))
                      }
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                      title="مسح الرابط"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {formData.url && getYouTubeEmbedUrl(formData.url) && (
                  <div className="rounded-2xl overflow-hidden border border-gray-200 shadow-xs">
                    <iframe
                      src={getYouTubeEmbedUrl(formData.url)}
                      className="w-full h-64"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      title="YouTube Preview"
                    />
                  </div>
                )}
              </div>
            ) : isExternalType ? (
              <div className="space-y-2">
                <label
                  htmlFor="answer-external-url"
                  className="flex items-center gap-1.5 text-xs font-extrabold text-gray-700"
                >
                  <ExternalLink className="w-4 h-4 text-[#06D6A0]" />
                  <span>الرابط الخارجي *</span>
                </label>
                <div className="relative">
                  <input
                    id="answer-external-url"
                    type="url"
                    dir="ltr"
                    value={formData.externalUrl || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        externalUrl: e.target.value,
                      }))
                    }
                    placeholder="https://drive.google.com/..."
                    className="w-full px-4 py-3 pl-10 bg-gray-50 border border-gray-200 rounded-2xl text-sm focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] outline-none"
                    required
                  />
                  {formData.externalUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, externalUrl: "" }))
                      }
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                      title="مسح الرابط"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-gray-500">
                  يمكنك وضع رابط Google Drive أو أي ملف أو صفحة خارجية
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <input
                  type="file"
                  id="file-upload"
                  accept={
                    formData.type === "PDF"
                      ? ".pdf"
                      : ".jpg,.jpeg,.png,.gif,.webp"
                  }
                  multiple={formData.type === "IMAGE"}
                  onChange={async (e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      const fileList = Array.from(files);
                      e.target.value = "";
                      if (formData.type === "IMAGE") {
                        for (const file of fileList) {
                          await onFileUpload(file);
                        }
                      } else {
                        await onFileUpload(fileList[0]);
                      }
                    }
                  }}
                  className="hidden"
                  disabled={uploadDisabled}
                />

                <label
                  htmlFor="file-upload"
                  className={`flex flex-col items-center justify-center gap-2 w-full px-6 py-7 border-2 border-dashed rounded-2xl transition-all text-center ${
                    uploadDisabled
                      ? "border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed"
                      : "border-[#1B9AAA]/60 bg-gradient-to-br from-[#1B9AAA]/[0.04] to-[#06D6A0]/[0.04] hover:from-[#1B9AAA]/[0.08] hover:to-[#06D6A0]/[0.08] hover:border-[#06D6A0] cursor-pointer text-[#1B9AAA]"
                  }`}
                >
                  <UploadCloud className="w-10 h-10" />
                  <p className="text-sm font-extrabold">
                    {formData.type === "IMAGE"
                      ? "اضغط لاختيار صورة أو عدة صور"
                      : "اضغط لاختيار ملف PDF"}
                  </p>
                  <p className="text-xs text-gray-500">
                    {!selectedGrade || !selectedUnit
                      ? "اختر المرحلة والوحدة في الخطوة (2) أولاً لتفعيل الرفع"
                      : formData.type === "PDF"
                        ? "ملف PDF بحد أقصى 10 ميجابايت"
                        : "JPG, PNG, GIF, WEBP — حتى 5 ميجابايت لكل صورة"}
                  </p>
                </label>

                {uploadProgress > 0 && uploadProgress < 100 && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold text-gray-600">
                      <span>جاري الرفع...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] h-2 rounded-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Uploaded PDF Confirmation Card */}
                {formData.type === "PDF" &&
                  formData.url &&
                  uploadProgress === 0 && (
                    <div className="flex items-center justify-between gap-3 bg-[#06D6A0]/10 border border-[#06D6A0]/35 rounded-2xl px-4 py-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-white text-[#06D6A0] flex items-center justify-center flex-shrink-0 shadow-xs">
                          <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-emerald-900">
                            تم رفع ملف PDF بنجاح
                          </p>
                          <p className="text-xs text-emerald-700 truncate mt-0.5">
                            {formData.url.split("/").pop()}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => openSafeExternalUrl(formData.url)}
                          className="p-2 rounded-xl bg-white text-[#1B9AAA] border border-[#1B9AAA]/25 hover:bg-[#1B9AAA] hover:text-white transition-colors"
                          title="فتح الملف في نافذة جديدة"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={handleRemovePdf}
                          className="p-2 rounded-xl bg-white text-[#EF476F] border border-[#EF476F]/25 hover:bg-[#EF476F] hover:text-white transition-colors"
                          title="حذف الملف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                {/* Uploaded Images Grid */}
                {formData.type === "IMAGE" &&
                  formData.images.length > 0 &&
                  uploadProgress === 0 && (
                    <div className="space-y-2.5">
                      <p className="text-xs font-extrabold text-gray-700">
                        الصور المرفوعة ({formData.images.length})
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {formData.images.map((imagePath, index) => (
                          <div
                            key={`${imagePath}-${index}`}
                            className="relative group bg-gray-100 border-2 border-gray-200 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all"
                          >
                            <div
                              className="relative w-full h-32 cursor-pointer"
                              onClick={() =>
                                setImageLightbox({ show: true, imagePath })
                              }
                            >
                              <UploadedThumbnail
                                thumbnail={formData.thumbnails[index]}
                                fullImage={imagePath}
                                alt={`صورة ${index + 1}`}
                              />
                            </div>

                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-all flex items-center justify-center gap-2 pointer-events-none">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setImageLightbox({ show: true, imagePath });
                                }}
                                className="pointer-events-auto opacity-0 group-hover:opacity-100 transition-opacity bg-[#1B9AAA] hover:bg-[#15818f] text-white p-2 rounded-xl shadow-lg"
                                title="معاينة بالحجم الكامل"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleRemoveImage(imagePath, index);
                                }}
                                className="pointer-events-auto opacity-0 group-hover:opacity-100 transition-opacity bg-[#EF476F] hover:bg-red-600 text-white p-2 rounded-xl shadow-lg"
                                title="حذف الصورة"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/65 to-transparent px-2.5 py-1.5 pointer-events-none">
                              <p className="text-[11px] text-white font-semibold truncate">
                                {imagePath.split("/").pop()}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            )}

            {/* Optional Supplementary External Link (for PDF / Image / YouTube) */}
            {!isExternalType && (
              <div className="pt-4 border-t border-gray-100 space-y-2">
                <label
                  htmlFor="answer-supplementary-url"
                  className="flex items-center gap-1.5 text-xs font-extrabold text-gray-600"
                >
                  <Link2 className="w-4 h-4 text-[#1B9AAA]" />
                  <span>رابط خارجي إضافي كمرجع (اختياري)</span>
                </label>
                <div className="relative">
                  <input
                    id="answer-supplementary-url"
                    type="url"
                    dir="ltr"
                    value={formData.externalUrl || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        externalUrl: e.target.value,
                      }))
                    }
                    placeholder="https://example.com/..."
                    className="w-full px-4 py-2.5 pl-10 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] outline-none"
                  />
                  {formData.externalUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, externalUrl: "" }))
                      }
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                      title="مسح الرابط"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Step 4: Publishing & Scheduling */}
          <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-gray-100">
              <span className="w-8 h-8 rounded-full bg-[#FFC43D] text-amber-950 font-extrabold text-sm flex items-center justify-center flex-shrink-0">
                4
              </span>
              <div>
                <h2 className="font-extrabold text-[#1A1A1A] text-base">
                  النشر والجدولة
                </h2>
                <p className="text-xs text-gray-500">
                  تحكم في وقت ظهور الإجابة للطلاب أو إخفائها مؤقتاً
                </p>
              </div>
            </div>

            {/* 3 Visual Status Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {STATUS_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = formData.status === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        status: opt.key,
                        publishAt:
                          opt.key === "SCHEDULED" ? prev.publishAt : null,
                      }))
                    }
                    className={`w-full p-3.5 rounded-2xl border-2 text-right flex items-center gap-3 transition-all ${
                      active
                        ? `${opt.activeClass} shadow-xs`
                        : "border-gray-100 bg-gray-50/70 text-gray-600 hover:bg-white hover:border-gray-200"
                    }`}
                  >
                    <Icon className="w-5 h-5 flex-shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold">{opt.label}</div>
                      <div className="text-[11px] opacity-80 truncate">
                        {opt.sub}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Egypt-Time Date Picker when Scheduled */}
            {formData.status === "SCHEDULED" && (
              <div className="p-4 rounded-2xl bg-[#FFC43D]/12 border border-[#FFC43D]/45 space-y-2">
                <label className="block text-xs font-extrabold text-amber-950">
                  موعد النشر التلقائي (توقيت مصر) *
                </label>
                <DatePicker
                  selected={formData.publishAt}
                  onChange={(date: Date | null) =>
                    setFormData((prev) => ({ ...prev, publishAt: date }))
                  }
                  showTimeSelect
                  timeFormat="HH:mm"
                  timeIntervals={15}
                  dateFormat="dd/MM/yyyy - HH:mm"
                  timeCaption="الوقت"
                  minDate={new Date()}
                  placeholderText="اختر التاريخ والوقت"
                  className="w-full px-4 py-2.5 bg-white border border-amber-300 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-[#FFC43D]"
                  isClearable
                />
                <p className="text-[11px] text-amber-900/80">
                  سيتم نشر الإجابة تلقائياً في الموعد المحدد بتوقيت القاهرة.
                </p>
              </div>
            )}

            {/* Visibility Toggle Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={formData.isVisible}
              onClick={() =>
                setFormData((prev) => ({ ...prev, isVisible: !prev.isVisible }))
              }
              className="w-full flex items-center justify-between gap-4 p-4 rounded-2xl bg-gray-50 border border-gray-200 hover:bg-gray-100/70 transition-colors text-right"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                    formData.isVisible
                      ? "bg-[#06D6A0]/15 text-emerald-700"
                      : "bg-gray-200 text-gray-500"
                  }`}
                >
                  {formData.isVisible ? (
                    <Eye className="w-5 h-5" />
                  ) : (
                    <EyeOff className="w-5 h-5" />
                  )}
                </span>
                <div>
                  <div className="text-sm font-extrabold text-[#1A1A1A]">
                    {formData.isVisible ? "مرئي للطلاب" : "مخفي مؤقتاً"}
                  </div>
                  <div className="text-xs text-gray-500">
                    إظهار أو إخفاء الإجابة بسرعة بدون حذفها (يعتمد على حالة النشر)
                  </div>
                </div>
              </div>
              <span
                className={`w-12 h-6 rounded-full p-0.5 transition-colors flex items-center flex-shrink-0 ${
                  formData.isVisible
                    ? "bg-[#06D6A0] justify-start"
                    : "bg-gray-300 justify-end"
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
              </span>
            </button>
          </section>

          {/* Bottom Save / Back / Delete Bar */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={isSaving}
                className="bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-7 py-3 rounded-xl font-bold hover:shadow-lg transition-all inline-flex items-center gap-2 disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{answerId ? "تحديث الإجابة" : "حفظ الإجابة"}</span>
              </button>
              <Link
                href="/admin/answers"
                className="px-6 py-3 bg-white border-2 border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-50 transition-all"
              >
                رجوع للقائمة
              </Link>
            </div>

            {answerId && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#EF476F]/12 text-[#EF476F] hover:bg-[#EF476F] hover:text-white text-sm font-bold transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>حذف الإجابة</span>
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Live Student-View Preview Popup (from Variant D) */}
      {showPreview && (
        <StudentAnswerPreviewModal
          formData={formData}
          gradeName={selectedGradeName}
          unitName={selectedUnitName}
          lessonName={selectedLessonName}
          getYouTubeEmbedUrl={getYouTubeEmbedUrl}
          onOpenLightbox={(imagePath) =>
            setImageLightbox({ show: true, imagePath })
          }
          onClose={() => setShowPreview(false)}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <ConfirmDeleteDialog
          title="حذف الإجابة نهائياً؟"
          description="سيتم حذف هذه الإجابة والملفات المرتبطة بها نهائياً ولا يمكن التراجع عن هذا الإجراء."
          details={[
            { label: "العنوان", value: formData.title || "إجابة بدون عنوان" },
            { label: "النوع", value: formData.type },
          ]}
          confirmLabel="احذف الإجابة"
          isDeleting={isDeleting}
          onConfirm={handleDeleteAnswer}
          onCancel={() => setShowDeleteConfirm(false)}
        />
      )}

      {/* Image Lightbox Modal */}
      {imageLightbox.show && (
        <div
          className="fixed inset-0 bg-black/95 z-[60] flex items-center justify-center p-4"
          onClick={() => setImageLightbox({ show: false, imagePath: "" })}
        >
          <div className="relative max-w-7xl w-full h-full flex items-center justify-center">
            <button
              type="button"
              onClick={() => setImageLightbox({ show: false, imagePath: "" })}
              className="absolute top-4 right-4 w-12 h-12 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-all z-10"
              aria-label="إغلاق الصورة"
            >
              <X className="w-6 h-6" />
            </button>
            <div className="relative max-w-full max-h-full">
              <Image
                src={imageLightbox.imagePath}
                alt="Preview"
                width={1920}
                height={1080}
                className="max-w-full max-h-[90vh] object-contain"
                onClick={(e) => e.stopPropagation()}
              />
            </div>
            <a
              href={imageLightbox.imagePath}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all flex items-center gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              <ExternalLink className="w-5 h-5" />
              <span>فتح في نافذة جديدة</span>
            </a>
          </div>
        </div>
      )}
    </>
  );
}
