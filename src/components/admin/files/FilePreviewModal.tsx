"use client";

import {
  formatFileBytes,
  formatFileDate,
  type FileRecord,
} from "@/hooks/useFiles";
import showToast from "@/lib/toast";
import { toSafeHref } from "@/lib/urlSafety";
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  History,
  Trash2,
  X,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

interface FilePreviewModalProps {
  file: FileRecord;
  onClose: () => void;
  onOpenVersions: (file: FileRecord) => void;
  onDelete: (fileId: string) => void;
}

function getUsageLabel(usedIn: string): string {
  switch (usedIn) {
    case "ANSWER":
      return "ملفات الإجابات";
    case "QUIZ":
      return "ملفات الاختبارات";
    case "STUDENT":
      return "صور المتصدرين";
    default:
      return "ملفات أخرى";
  }
}

export function FilePreviewModal({
  file,
  onClose,
  onOpenVersions,
  onDelete,
}: FilePreviewModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const safeHref = toSafeHref(file.path);
  const isImage = file.type === "IMAGE" || file.type === "THUMBNAIL";

  const handleCopyPath = async () => {
    try {
      const fullUrl = file.path.startsWith("http")
        ? file.path
        : `${window.location.origin}${file.path}`;
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      showToast.success("تم نسخ رابط الملف");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast.error("فشل نسخ الرابط");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`معاينة ${file.originalName}`}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col rounded-3xl bg-white shadow-2xl border border-gray-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Brand Header */}
        <div className="flex-shrink-0 flex items-center justify-between gap-3 px-6 py-4 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center flex-shrink-0">
              <Eye className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold truncate">
                {file.originalName}
              </h2>
              <p className="text-xs text-white/85">
                {getUsageLabel(file.usedIn)} • {formatFileBytes(file.size)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white hover:bg-white/20 transition-colors flex-shrink-0"
            aria-label="إغلاق المعاينة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto modal-scroll p-5 sm:p-6 bg-gray-50 space-y-4">
          {isImage && safeHref ? (
            <div className="relative w-full h-[46vh] rounded-2xl overflow-hidden bg-white border border-gray-200 flex items-center justify-center">
              <Image
                src={safeHref}
                alt={file.originalName}
                fill
                sizes="(max-width: 768px) 92vw, 720px"
                className="object-contain p-2"
              />
            </div>
          ) : file.type === "PDF" && safeHref ? (
            <iframe
              src={safeHref}
              title={file.originalName}
              className="w-full h-[52vh] rounded-2xl border border-gray-200 bg-white"
            />
          ) : (
            <div className="h-44 rounded-2xl bg-white border border-gray-200 flex flex-col items-center justify-center gap-2 text-gray-500">
              <FileText className="w-10 h-10 text-[#EF476F]" />
              <span className="text-sm font-bold">
                المعاينة المباشرة غير متاحة لهذا النوع
              </span>
            </div>
          )}

          {/* File Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="p-3 rounded-2xl bg-white border border-gray-200/80">
              <div className="text-[11px] font-bold text-gray-400">الحالة</div>
              <div className="mt-1">
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                    file.isOrphaned
                      ? "bg-[#FFC43D]/25 text-amber-950"
                      : "bg-[#06D6A0]/15 text-emerald-800"
                  }`}
                >
                  {file.isOrphaned ? "يتيم (غير مرتبط)" : "مرتبط ونشط"}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-white border border-gray-200/80">
              <div className="text-[11px] font-bold text-gray-400">النوع</div>
              <div className="font-extrabold text-[#1A1A1A] mt-1">
                {file.type}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-white border border-gray-200/80">
              <div className="text-[11px] font-bold text-gray-400">التاريخ</div>
              <div className="font-bold text-[#1A1A1A] mt-1">
                {formatFileDate(file.createdAt)}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-white border border-gray-200/80">
              <div className="text-[11px] font-bold text-gray-400">
                الإصدارات
              </div>
              <div className="font-extrabold text-[#1B9AAA] mt-1">
                {file.versionsCount}
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-gray-200/80">
            <div className="text-[11px] font-bold text-gray-400 mb-1">
              مسار الملف
            </div>
            <p dir="ltr" className="text-xs font-mono text-gray-600 break-all">
              {file.path}
            </p>
          </div>
        </div>

        {/* Pinned Action Footer */}
        <div className="flex-shrink-0 px-6 py-4 border-t border-gray-100 bg-white flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {safeHref && (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-[#1B9AAA]/12 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>فتح في نافذة</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleCopyPath}
              className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#06D6A0]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? "تم النسخ" : "نسخ الرابط"}</span>
            </button>
            {file.versionsCount > 1 && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenVersions(file);
                }}
                className="px-4 py-2 rounded-xl bg-[#FFC43D]/20 text-amber-900 hover:bg-[#FFC43D]/35 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
              >
                <History className="w-3.5 h-3.5" />
                <span>الإصدارات ({file.versionsCount})</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onDelete(file.id)}
              className="px-4 py-2 rounded-xl bg-[#EF476F]/12 text-[#EF476F] hover:bg-[#EF476F] hover:text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>حذف الملف</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-extrabold transition-colors"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
