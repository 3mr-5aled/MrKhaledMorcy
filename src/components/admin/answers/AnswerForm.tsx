"use client";

import ConfirmDeleteDialog from "@/components/admin/participants/ConfirmDeleteDialog";
import { PreviewModal } from "@/components/admin/answers/PreviewModal";
import { useAnswerEditor } from "@/hooks/useAnswerEditor";
import { getTimeRemaining } from "@/lib/dateUtils";
import showToast from "@/lib/toast";
import { openSafeExternalUrl } from "@/lib/urlSafety";
import type { AnswerFormData } from "@/types/entities";
import {
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Save,
  Trash2,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import React, { useState } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

interface AnswerFormProps {
  answerId?: string;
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

  const canPreview =
    (formData.type === "PDF" && Boolean(formData.url)) ||
    (formData.type === "IMAGE" &&
      (formData.images.length > 0 || Boolean(formData.url))) ||
    (formData.type === "YOUTUBE" && Boolean(getYouTubeEmbedUrl(formData.url)));

  const renderStatusBadge = () => {
    if (formData.status === "PUBLISHED") {
      return formData.isVisible ? (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#06D6A0]/15 text-emerald-800">
          منشور
        </span>
      ) : (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-700">
          منشور (مخفي)
        </span>
      );
    }
    if (formData.status === "SCHEDULED") {
      const remaining = formData.publishAt
        ? getTimeRemaining(formData.publishAt)
        : "";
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

  return (
    <>
      <div className="space-y-6 pb-16">
        {/* Top Action Bar (matches QuizBuilder visual language) */}
        <div className="bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-gray-100 flex flex-wrap items-center justify-between gap-4">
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
                <h1 className="text-lg sm:text-2xl font-bold text-gray-900">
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

          {/* Color-coded Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            {canPreview && (
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                className="px-4 py-2.5 bg-[#FFC43D]/20 text-amber-900 border border-[#FFC43D]/50 rounded-xl text-sm font-bold hover:bg-[#FFC43D]/35 flex items-center gap-2 transition-colors"
              >
                <Eye className="w-4 h-4" />
                <span>معاينة</span>
              </button>
            )}

            {answerId && (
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
            )}

            <button
              type="submit"
              form="answer-editor-form"
              disabled={isSaving}
              className="px-5 py-2.5 border-2 border-[#1B9AAA] text-[#1B9AAA] rounded-xl text-sm font-bold hover:bg-[#1B9AAA]/5 flex items-center gap-2 transition-all disabled:opacity-60"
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

        {/* Full-Page Form Card */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
          <form
            id="answer-editor-form"
            onSubmit={onSubmit}
            className="p-6 space-y-6"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  العنوان
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, title: e.target.value }))
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  نوع الفئة
                </label>
                <select
                  value={formData.categoryType}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      categoryType: e.target.value as AnswerFormData["categoryType"],
                    }))
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                  required
                >
                  <option value="LESSON">درس</option>
                  <option value="UNIT_EXERCISE">تمارين على الوحدة</option>
                  <option value="EXAM">امتحان</option>
                  <option value="OTHER">أخرى (مخصص)</option>
                </select>
              </div>
            </div>

            {formData.categoryType === "OTHER" && (
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  عنوان مخصص
                </label>
                <input
                  type="text"
                  value={formData.customTitle}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, customTitle: e.target.value }))
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                  placeholder="مثال: تمارين على الوحدة 1 و 2 و 3"
                />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  المرحلة الدراسية
                </label>
                <select
                  value={selectedGrade}
                  onChange={(e) => onGradeChange(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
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

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  الوحدة
                </label>
                <select
                  value={selectedUnit}
                  onChange={(e) => onUnitChange(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                  disabled={!selectedGrade}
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

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  الدرس
                </label>
                <select
                  value={formData.lessonId}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, lessonId: e.target.value }))
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                  disabled={!selectedUnit}
                >
                  <option value="">اختر الدرس (اختياري)</option>
                  {lessons.map((lesson) => (
                    <option key={lesson.id} value={lesson.id}>
                      {lesson.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                نوع الإجابة
              </label>
              <select
                value={formData.type}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    type: e.target.value as AnswerFormData["type"],
                  }))
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                required
              >
                <option value="PDF">PDF</option>
                <option value="IMAGE">صورة</option>
                <option value="YOUTUBE">فيديو يوتيوب</option>
                <option value="EXTERNAL_LINK">رابط خارجي</option>
              </select>
            </div>

            {formData.type === "YOUTUBE" ? (
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  رابط فيديو يوتيوب
                </label>
                <input
                  type="url"
                  value={formData.url}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, url: e.target.value }))
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                  placeholder="https://www.youtube.com/watch?v=..."
                  required
                />
                {formData.url && getYouTubeEmbedUrl(formData.url) && (
                  <div className="mt-3">
                    <p className="text-sm font-semibold text-gray-700 mb-2">
                      معاينة الفيديو
                    </p>
                    <div className="relative rounded-xl overflow-hidden shadow-lg">
                      <iframe
                        src={getYouTubeEmbedUrl(formData.url)}
                        className="w-full h-64"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        title="YouTube Preview"
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : formData.type === "EXTERNAL_LINK" ? (
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  <div className="flex items-center gap-2">
                    <svg
                      className="w-5 h-5 text-[#1B9AAA]"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                      />
                    </svg>
                    الرابط الخارجي
                  </div>
                </label>
                <div className="relative">
                  <input
                    type="url"
                    value={formData.externalUrl || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        externalUrl: e.target.value,
                      }))
                    }
                    className="w-full px-4 py-2 pr-10 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                    placeholder="https://example.com/..."
                    required
                  />
                  {formData.externalUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, externalUrl: "" }))
                      }
                      className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                      title="مسح الرابط"
                    >
                      <svg
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                    </button>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  أدخل أي رابط خارجي
                </p>
              </div>
            ) : (
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  رفع ملف (
                  {formData.type === "PDF" ? "PDF ≤ 10MB" : "صورة ≤ 5MB"})
                </label>

                {/* Hidden file input */}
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
                      // Upload sequentially so progress and form state stay consistent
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
                  disabled={
                    !selectedGrade || !selectedUnit || uploadProgress > 0
                  }
                />

                {/* Custom upload button */}
                <label
                  htmlFor="file-upload"
                  className={`
                    flex items-center justify-center gap-3 w-full px-6 py-4 
                    border-2 border-dashed rounded-xl transition-all duration-200
                    ${
                      !selectedGrade || !selectedUnit || uploadProgress > 0
                        ? "border-gray-300 bg-gray-50 cursor-not-allowed opacity-60"
                        : "border-[#1B9AAA] bg-gradient-to-br from-[#1B9AAA]/5 to-[#06D6A0]/5 hover:from-[#1B9AAA]/10 hover:to-[#06D6A0]/10 cursor-pointer hover:border-[#06D6A0] hover:shadow-md"
                    }
                  `}
                >
                  <div className="flex flex-col items-center gap-2">
                    <svg
                      className={`w-10 h-10 ${
                        !selectedGrade || !selectedUnit || uploadProgress > 0
                          ? "text-gray-400"
                          : "text-[#1B9AAA]"
                      }`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                      />
                    </svg>
                    <div className="text-center">
                      <p
                        className={`text-sm font-semibold ${
                          !selectedGrade ||
                          !selectedUnit ||
                          uploadProgress > 0
                            ? "text-gray-500"
                            : "text-[#1B9AAA]"
                        }`}
                      >
                        {formData.type === "IMAGE"
                          ? "اضغط لاختيار صور متعددة أو اسحبها هنا"
                          : "اضغط لاختيار ملف أو اسحب الملف هنا"}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {formData.type === "PDF"
                          ? "PDF حتى 10 ميجابايت"
                          : "صور متعددة - JPG, PNG, GIF, WEBP حتى 5 ميجابايت لكل صورة"}
                      </p>
                    </div>
                  </div>
                </label>

                {uploadProgress > 0 && uploadProgress < 100 && (
                  <div className="mt-3">
                    <div className="flex justify-between text-sm text-gray-600 mb-1">
                      <span>جاري الرفع...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] h-2 rounded-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      ></div>
                    </div>
                  </div>
                )}

                {/* Success message for PDF/YouTube */}
                {formData.type !== "IMAGE" &&
                  formData.url &&
                  uploadProgress === 0 && (
                    <div className="mt-3 flex items-center justify-between bg-gradient-to-r from-green-50 to-emerald-50 border border-green-300 rounded-xl px-4 py-3 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="flex-shrink-0 w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                          <svg
                            className="w-6 h-6 text-green-600"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                            />
                          </svg>
                        </div>
                        <div>
                          <p className="text-sm font-bold text-green-800">
                            تم رفع الملف بنجاح
                          </p>
                          <p className="text-xs text-green-600 mt-0.5 truncate max-w-xs">
                            {formData.url.split("/").pop()}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {formData.type === "PDF" && (
                          <button
                            type="button"
                            onClick={() => openSafeExternalUrl(formData.url)}
                            className="flex-shrink-0 text-blue-600 hover:text-white hover:bg-blue-600 p-2 rounded-lg hover:shadow-md transition-all duration-200 border border-blue-200 hover:border-blue-600"
                            title="معاينة"
                          >
                            <svg
                              className="w-5 h-5"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                              />
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                              />
                            </svg>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            const isSavedOnServer =
                              editingAnswer?.url === formData.url;
                            if (isSavedOnServer) {
                              // Defer physical deletion until the admin saves the edit so Cancel stays safe
                              setFormData((prev) => ({ ...prev, url: "" }));
                              showToast.success(
                                "تم إزالة الملف (سيُحذف نهائياً عند حفظ التعديلات)",
                              );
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
                          }}
                          className="flex-shrink-0 text-red-600 hover:text-white hover:bg-red-600 p-2 rounded-lg hover:shadow-md transition-all duration-200 border border-red-200 hover:border-red-600"
                          title="حذف الملف"
                        >
                          <svg
                            className="w-5 h-5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                        </button>
                      </div>
                    </div>
                  )}

                {/* Display uploaded images for IMAGE type */}
                {formData.type === "IMAGE" &&
                  formData.images.length > 0 &&
                  uploadProgress === 0 && (
                    <div className="mt-3 space-y-2">
                      <p className="text-sm font-semibold text-gray-700">
                        الصور المرفوعة ({formData.images.length})
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {formData.images.map((imagePath, index) => (
                          <div
                            key={index}
                            className="relative group bg-gradient-to-br from-gray-50 to-gray-100 border-2 border-gray-200 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all"
                          >
                            <div
                              className="relative w-full h-32 cursor-pointer bg-gray-200"
                              onClick={() =>
                                setImageLightbox({ show: true, imagePath })
                              }
                            >
                              <img
                                src={formData.thumbnails[index] || imagePath}
                                alt={`صورة ${index + 1}`}
                                className="w-full h-full object-cover"
                                title="اضغط للعرض بالحجم الكامل"
                                onError={(e) => {
                                  if (e.currentTarget.dataset.fallbackApplied) {
                                    return;
                                  }
                                  e.currentTarget.dataset.fallbackApplied = "1";
                                  e.currentTarget.src = imagePath;
                                }}
                              />
                            </div>
                            <div className="absolute inset-0 bg-opacity-0 group-hover:bg-opacity-40 transition-all flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setImageLightbox({ show: true, imagePath });
                                }}
                                className="opacity-0 group-hover:opacity-100 transition-opacity bg-blue-600 hover:bg-blue-700 text-white p-2 rounded-lg shadow-lg"
                                title="معاينة"
                              >
                                <svg
                                  className="w-5 h-5"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                                  />
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                                  />
                                </svg>
                              </button>
                              <button
                                type="button"
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  const isSavedOnServer = Boolean(
                                    editingAnswer?.images?.includes(imagePath),
                                  );
                                  if (isSavedOnServer) {
                                    // Defer storage deletion until Save so Cancel never breaks live answers
                                    setFormData((prev) => ({
                                      ...prev,
                                      images: prev.images.filter(
                                        (_, i) => i !== index,
                                      ),
                                      thumbnails: prev.thumbnails.filter(
                                        (_, i) => i !== index,
                                      ),
                                    }));
                                    showToast.success(
                                      "تم إزالة الصورة (ستُحذف نهائياً عند حفظ التعديلات)",
                                    );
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
                                      images: prev.images.filter(
                                        (_, i) => i !== index,
                                      ),
                                      thumbnails: prev.thumbnails.filter(
                                        (_, i) => i !== index,
                                      ),
                                    }));
                                    showToast.success("تم حذف الصورة بنجاح");
                                  } catch (error) {
                                    console.error(
                                      "Error deleting image:",
                                      error,
                                    );
                                    showToast.error(
                                      "حدث خطأ أثناء حذف الصورة",
                                    );
                                  }
                                }}
                                className="opacity-0 group-hover:opacity-100 transition-opacity bg-red-600 hover:bg-red-700 text-white p-2 rounded-lg shadow-lg"
                                title="حذف الصورة"
                              >
                                <svg
                                  className="w-5 h-5"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                  />
                                </svg>
                              </button>
                            </div>
                            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                              <p className="text-xs text-white font-medium truncate">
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

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                الوصف (اختياري)
              </label>
              <textarea
                value={formData.description}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, description: e.target.value }))
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                rows={3}
              />
            </div>

            {formData.type !== "EXTERNAL_LINK" && (
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  <div className="flex items-center gap-2">
                    <svg
                      className="w-5 h-5 text-[#1B9AAA]"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                      />
                    </svg>
                    رابط خارجي إضافي (اختياري)
                  </div>
                </label>
                <div className="relative">
                  <input
                    type="url"
                    value={formData.externalUrl || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        externalUrl: e.target.value,
                      }))
                    }
                    className="w-full px-4 py-2 pr-10 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                    placeholder="https://example.com/..."
                  />
                  {formData.externalUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, externalUrl: "" }))
                      }
                      className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                      title="مسح الرابط"
                    >
                      <svg
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                    </button>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  يمكنك إضافة رابط خارجي كمرجع إضافي
                </p>
              </div>
            )}

            {/* Publishing Schedule Section */}
            <div className="bg-gradient-to-br from-[#FFC43D]/10 to-[#EF476F]/10 rounded-xl p-6 border-2 border-[#FFC43D]/30 space-y-4">
              <div className="flex items-center gap-2 text-[#EF476F] font-bold text-lg">
                <svg
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                إعدادات الجدولة والنشر
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    حالة النشر
                  </label>
                  <div className="space-y-2">
                    <label className="flex items-center gap-3 p-3 border-2 rounded-xl cursor-pointer transition-all hover:bg-white">
                      <input
                        type="radio"
                        name="status"
                        value="DRAFT"
                        checked={formData.status === "DRAFT"}
                        onChange={() =>
                          setFormData((prev) => ({
                            ...prev,
                            status: "DRAFT",
                          }))
                        }
                        className="w-5 h-5 text-[#1B9AAA] focus:ring-[#1B9AAA]"
                      />
                      <div>
                        <div className="font-semibold text-gray-700">
                          مسودة
                        </div>
                        <div className="text-xs text-gray-500">
                          غير مرئي للطلاب
                        </div>
                      </div>
                    </label>
                    <label className="flex items-center gap-3 p-3 border-2 rounded-xl cursor-pointer transition-all hover:bg-white">
                      <input
                        type="radio"
                        name="status"
                        value="SCHEDULED"
                        checked={formData.status === "SCHEDULED"}
                        onChange={() =>
                          setFormData((prev) => ({
                            ...prev,
                            status: "SCHEDULED",
                          }))
                        }
                        className="w-5 h-5 text-[#FFC43D] focus:ring-[#FFC43D]"
                      />
                      <div>
                        <div className="font-semibold text-gray-700">
                          مجدول
                        </div>
                        <div className="text-xs text-gray-500">
                          سيُنشر في الموعد المحدد
                        </div>
                      </div>
                    </label>
                    <label className="flex items-center gap-3 p-3 border-2 rounded-xl cursor-pointer transition-all hover:bg-white">
                      <input
                        type="radio"
                        name="status"
                        value="PUBLISHED"
                        checked={formData.status === "PUBLISHED"}
                        onChange={() =>
                          setFormData((prev) => ({
                            ...prev,
                            status: "PUBLISHED",
                          }))
                        }
                        className="w-5 h-5 text-[#06D6A0] focus:ring-[#06D6A0]"
                      />
                      <div>
                        <div className="font-semibold text-gray-700">
                          منشور
                        </div>
                        <div className="text-xs text-gray-500">
                          مرئي للطلاب الآن
                        </div>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      موعد النشر (توقيت مصر)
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
                      placeholderText="اختر موعد النشر (اختياري)"
                      className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                      isClearable
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      اترك فارغاً للنشر الفوري أو حدد موعد مستقبلي
                    </p>
                  </div>

                  <div>
                    <label className="flex items-center gap-3 p-3 border-2 border-gray-300 rounded-xl cursor-pointer transition-all hover:bg-gray-50">
                      <input
                        type="checkbox"
                        checked={formData.isVisible}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            isVisible: e.target.checked,
                          }))
                        }
                        className="w-5 h-5 text-[#06D6A0] focus:ring-[#06D6A0] rounded"
                      />
                      <div>
                        <div className="font-semibold text-gray-700">
                          مرئي
                        </div>
                        <div className="text-xs text-gray-500">
                          إظهار هذه الإجابة للطلاب (يعتمد على حالة النشر
                          والموعد)
                        </div>
                      </div>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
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
      </div>

      {/* Answer Content Preview Modal */}
      {showPreview && (
        <PreviewModal
          state={{
            show: true,
            type: formData.type,
            url: formData.url || "",
            images: formData.images || [],
            title: formData.title || "معاينة الإجابة",
          }}
          onClose={() => setShowPreview(false)}
          getYouTubeEmbedUrl={getYouTubeEmbedUrl}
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
              onClick={() => setImageLightbox({ show: false, imagePath: "" })}
              className="absolute top-4 right-4 w-12 h-12 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-all z-10"
            >
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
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
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                />
              </svg>
              فتح في نافذة جديدة
            </a>
          </div>
        </div>
      )}
    </>
  );
}
