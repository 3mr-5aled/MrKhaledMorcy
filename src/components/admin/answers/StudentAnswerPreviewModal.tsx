"use client";

import { getTimeRemaining } from "@/lib/dateUtils";
import { toSafeHref } from "@/lib/urlSafety";
import type { AnswerFormData } from "@/types/entities";
import {
  BookOpen,
  Download,
  ExternalLink,
  Eye,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  Link2,
  PlayCircle,
  Search,
  X,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

interface StudentAnswerPreviewModalProps {
  formData: AnswerFormData;
  gradeName?: string;
  unitName?: string;
  lessonName?: string;
  getYouTubeEmbedUrl: (url: string) => string;
  onOpenLightbox: (imagePath: string) => void;
  onClose: () => void;
}

function getStudentCategoryHeading(
  categoryType: AnswerFormData["categoryType"],
  customTitle: string,
): string {
  switch (categoryType) {
    case "LESSON":
      return "إجابات الدروس";
    case "UNIT_EXERCISE":
      return "تمارين على الوحدة";
    case "EXAM":
      return "امتحانات";
    case "OTHER":
      return customTitle.trim() || "أخرى";
    default:
      return "الإجابات";
  }
}

function PreviewCardImage({
  thumbnail,
  fullImage,
  alt,
  sizes,
}: {
  thumbnail?: string;
  fullImage: string;
  alt: string;
  sizes: string;
}) {
  const [src, setSrc] = useState(thumbnail || fullImage);

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      className="object-cover group-hover:scale-105 transition-transform duration-300"
      onError={() => {
        if (src !== fullImage) {
          setSrc(fullImage);
        }
      }}
    />
  );
}

export function StudentAnswerPreviewModal({
  formData,
  gradeName,
  unitName,
  lessonName,
  getYouTubeEmbedUrl,
  onOpenLightbox,
  onClose,
}: StudentAnswerPreviewModalProps) {
  const [showInlinePdf, setShowInlinePdf] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const safePdfUrl = formData.type === "PDF" ? toSafeHref(formData.url) : null;
  const safeExternalUrl = toSafeHref(formData.externalUrl);
  const safeYoutubeUrl =
    formData.type === "YOUTUBE" && formData.url
      ? getYouTubeEmbedUrl(formData.url)
      : "";
  const previewImages =
    formData.type === "IMAGE"
      ? formData.images.length > 0
        ? formData.images
        : formData.url
          ? [formData.url]
          : []
      : [];

  const isExternalType =
    formData.type === "EXTERNAL_LINK" || formData.type === "DRIVE";

  const statusMeta = (() => {
    if (formData.status === "PUBLISHED" && formData.isVisible) {
      return {
        label: "مرئي للطلاب الآن",
        className: "bg-white/20 text-white border-white/30",
      };
    }
    if (formData.status === "PUBLISHED" && !formData.isVisible) {
      return {
        label: "منشور لكن مخفي مؤقتاً",
        className: "bg-black/25 text-white border-white/25",
      };
    }
    if (formData.status === "SCHEDULED") {
      const remaining = formData.publishAt
        ? getTimeRemaining(formData.publishAt)
        : "";
      return {
        label: remaining ? `مجدول (${remaining})` : "مجدول للنشر",
        className: "bg-[#FFC43D] text-amber-950 border-[#FFC43D]",
      };
    }
    return {
      label: "مسودة — غير مرئي للطلاب بعد",
      className: "bg-white/20 text-white border-white/30",
    };
  })();

  const categoryHeading = getStudentCategoryHeading(
    formData.categoryType,
    formData.customTitle,
  );

  return (
    <div
      className="fixed inset-0 bg-black/55 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="معاينة الإجابة كما يراها الطالب"
    >
      <div
        className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col border border-gray-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Brand Gradient Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center flex-shrink-0">
              <Eye className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-extrabold truncate">
                  معاينة حية — كيف يراها الطالب
                </h3>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${statusMeta.className}`}
                >
                  {statusMeta.label}
                </span>
              </div>
              <p className="text-xs text-white/85 mt-0.5">
                الشكل الفعلي للبطاقة داخل صفحة{" "}
                <span dir="ltr" className="font-mono font-bold">
                  /answers
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-white hover:bg-white/20 p-2 rounded-xl transition-colors flex-shrink-0"
            aria-label="إغلاق المعاينة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Simulated Student /answers Page Surface */}
        <div className="p-5 sm:p-6 overflow-y-auto bg-gray-50 space-y-5 flex-1">
          {/* Curriculum Location Breadcrumb */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-gray-700">
              <GraduationCap className="w-3.5 h-3.5 text-[#1B9AAA]" />
              {gradeName || "لم يتم اختيار المرحلة"}
            </span>
            <span className="text-gray-400">‹</span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-gray-700">
              <Layers className="w-3.5 h-3.5 text-[#06D6A0]" />
              {unitName || "لم يتم اختيار الوحدة"}
            </span>
            {lessonName && (
              <>
                <span className="text-gray-400">‹</span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-gray-700">
                  <BookOpen className="w-3.5 h-3.5 text-amber-600" />
                  {lessonName}
                </span>
              </>
            )}
          </div>

          {/* Simulated Section Heading + Student Card */}
          <div className="bg-gradient-to-br from-[#1B9AAA]/10 via-white to-[#06D6A0]/10 rounded-3xl p-5 sm:p-6 border border-[#1B9AAA]/15 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-lg font-extrabold text-[#1A1A1A]">
                {categoryHeading}
              </h4>
              <span className="text-[11px] font-bold text-gray-500 bg-white px-2.5 py-1 rounded-full border border-gray-200">
                معاينة بطاقة الطالب
              </span>
            </div>

            {/* Exact Student Card Structure from /answers */}
            <div className="max-w-md mx-auto bg-white rounded-2xl p-6 shadow-md border border-gray-100 flex flex-col gap-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  {formData.title.trim() || "عنوان الإجابة سيظهر هنا"}
                </h3>
                {formData.description.trim() && (
                  <p className="text-sm text-gray-600 mt-1.5 whitespace-pre-line">
                    {formData.description}
                  </p>
                )}
              </div>

              {/* Action Buttons (PDF / External Link / Supplementary Link) */}
              <div className="flex flex-col gap-2">
                {formData.type === "PDF" &&
                  (safePdfUrl ? (
                    <a
                      href={safePdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#EF476F] to-[#FFC43D] text-white px-4 py-2.5 rounded-xl font-bold hover:shadow-lg transition-all"
                    >
                      <Download className="w-5 h-5" />
                      <span>تحميل PDF</span>
                    </a>
                  ) : (
                    <div className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 text-xs font-bold text-gray-400">
                      <FileText className="w-4 h-4" />
                      <span>لم يتم رفع ملف PDF بعد</span>
                    </div>
                  ))}

                {isExternalType &&
                  (safeExternalUrl ? (
                    <a
                      href={safeExternalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-4 py-2.5 rounded-xl font-bold hover:shadow-lg transition-all"
                    >
                      <ExternalLink className="w-5 h-5" />
                      <span>فتح الرابط</span>
                    </a>
                  ) : (
                    <div className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 text-xs font-bold text-gray-400">
                      <Link2 className="w-4 h-4" />
                      <span>لم يتم إدخال الرابط الخارجي بعد</span>
                    </div>
                  ))}

                {!isExternalType && safeExternalUrl && (
                  <a
                    href={safeExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-4 py-2.5 rounded-xl font-bold hover:shadow-lg transition-all"
                  >
                    <ExternalLink className="w-5 h-5" />
                    <span>رابط خارجي</span>
                  </a>
                )}
              </div>

              {/* IMAGE Preview Grid matching /answers */}
              {formData.type === "IMAGE" &&
                (previewImages.length > 0 ? (
                  <div
                    className={
                      previewImages.length > 1
                        ? "grid grid-cols-2 gap-2"
                        : "block"
                    }
                  >
                    {previewImages.map((imagePath, idx) => (
                      <button
                        key={`${imagePath}-${idx}`}
                        type="button"
                        onClick={() => onOpenLightbox(imagePath)}
                        className={`relative w-full ${
                          previewImages.length > 1 ? "h-32" : "h-48"
                        } rounded-xl overflow-hidden cursor-pointer group bg-gray-100`}
                      >
                        <PreviewCardImage
                          thumbnail={formData.thumbnails[idx]}
                          fullImage={imagePath}
                          alt={`${formData.title || "إجابة"} - صورة ${idx + 1}`}
                          sizes="(max-width: 768px) 50vw, 320px"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-all flex items-center justify-center">
                          <Search className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="h-32 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 flex flex-col items-center justify-center gap-1.5 text-xs font-bold text-gray-400">
                    <ImageIcon className="w-6 h-6" />
                    <span>لم يتم رفع صور بعد</span>
                  </div>
                ))}

              {/* YOUTUBE Embedded Player matching /answers */}
              {formData.type === "YOUTUBE" &&
                (safeYoutubeUrl ? (
                  <div className="relative h-52 rounded-xl overflow-hidden border border-gray-200">
                    <iframe
                      src={safeYoutubeUrl}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      title="YouTube Student Preview"
                    />
                  </div>
                ) : (
                  <div className="h-40 rounded-xl bg-gray-900 text-white/85 flex flex-col items-center justify-center gap-2 text-xs font-bold">
                    <PlayCircle className="w-8 h-8 text-[#FFC43D]" />
                    <span>أدخل رابط فيديو يوتيوب صحيح للمعاينة</span>
                  </div>
                ))}
            </div>

            {/* Optional Full PDF Document Viewer inside Modal */}
            {formData.type === "PDF" && safePdfUrl && (
              <div className="pt-2 space-y-3">
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowInlinePdf((prev) => !prev)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-gray-200 text-xs font-extrabold text-[#1B9AAA] hover:bg-[#1B9AAA]/5 transition-colors shadow-xs"
                  >
                    <FileText className="w-4 h-4" />
                    <span>
                      {showInlinePdf
                        ? "إخفاء محتوى ملف PDF"
                        : "استعراض محتوى ملف PDF هنا"}
                    </span>
                  </button>
                </div>

                {showInlinePdf && (
                  <iframe
                    src={safePdfUrl}
                    className="w-full h-[55vh] border-2 border-gray-200 rounded-2xl bg-white"
                    title="PDF Document Preview"
                  />
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-gray-100 flex items-center justify-between gap-3">
          <p className="text-xs text-gray-500">
            هذه المعاينة تعكس التعديلات الحالية قبل الحفظ أو النشر.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-extrabold transition-colors"
          >
            إغلاق المعاينة
          </button>
        </div>
      </div>
    </div>
  );
}
