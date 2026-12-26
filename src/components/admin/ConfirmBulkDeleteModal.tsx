"use client";

import { formatFileBytes } from "@/hooks/useFiles";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";

interface FileDeleteInfo {
  id: string;
  path: string;
  originalName?: string;
  size: number;
  type: string;
  usedIn: string;
  linkedRecordId: string | null;
  isOrphaned: boolean;
}

interface ConfirmBulkDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  files: FileDeleteInfo[];
  isDeleting: boolean;
}

export default function ConfirmBulkDeleteModal(
  props: ConfirmBulkDeleteModalProps,
) {
  if (!props.isOpen) return null;
  return <ConfirmBulkDeleteModalContent {...props} />;
}

function ConfirmBulkDeleteModalContent({
  onClose,
  onConfirm,
  files,
  isDeleting,
}: ConfirmBulkDeleteModalProps) {
  const [reason, setReason] = useState("");
  const [understood, setUnderstood] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, isDeleting]);

  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  const orphanedCount = files.filter((f) => f.isOrphaned).length;
  const linkedCount = files.length - orphanedCount;

  const typeBreakdown = files.reduce(
    (acc, file) => {
      acc[file.type] = (acc[file.type] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const handleConfirm = () => {
    if (!understood || isDeleting) return;
    onConfirm(reason.trim() || "حذف من إدارة الملفات");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={() => !isDeleting && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="تأكيد حذف الملفات"
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col rounded-3xl bg-white shadow-2xl border border-gray-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Danger Gradient Header */}
        <div className="flex-shrink-0 flex items-center justify-between gap-3 px-6 py-4 bg-gradient-to-r from-[#EF476F] to-red-600 text-white">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold">
                {files.length === 1
                  ? "تأكيد حذف الملف"
                  : `تأكيد حذف ${files.length} ملفات`}
              </h2>
              <p className="text-xs text-white/85">
                راجع تفاصيل الملفات المحددة قبل تنفيذ الحذف
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="p-2 rounded-xl text-white hover:bg-white/20 transition-colors disabled:opacity-50"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto modal-scroll p-6 space-y-5">
          {/* Summary Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-2xl bg-[#EF476F]/8 border border-[#EF476F]/20 text-center">
              <div className="text-[11px] font-bold text-gray-500">العدد</div>
              <div className="text-lg font-extrabold text-[#EF476F]">
                {files.length}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200/80 text-center">
              <div className="text-[11px] font-bold text-gray-500">الحجم</div>
              <div className="text-sm font-mono font-extrabold text-[#1A1A1A] mt-1">
                {formatFileBytes(totalSize)}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-[#06D6A0]/12 border border-[#06D6A0]/25 text-center">
              <div className="text-[11px] font-bold text-gray-500">يتيمة</div>
              <div className="text-lg font-extrabold text-emerald-700">
                {orphanedCount}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-[#FFC43D]/20 border border-[#FFC43D]/40 text-center">
              <div className="text-[11px] font-bold text-gray-500">مرتبطة</div>
              <div className="text-lg font-extrabold text-amber-900">
                {linkedCount}
              </div>
            </div>
          </div>

          {/* Type Breakdown */}
          <div className="flex flex-wrap items-center gap-2">
            {Object.entries(typeBreakdown).map(([type, count]) => (
              <span
                key={type}
                className="px-3 py-1 rounded-full bg-[#1B9AAA]/10 text-[#1B9AAA] text-xs font-extrabold"
              >
                {type}: {count}
              </span>
            ))}
          </div>

          {/* Linked Warning */}
          {linkedCount > 0 && (
            <div className="rounded-2xl border border-[#FFC43D]/60 bg-[#FFC43D]/15 p-4 space-y-1">
              <div className="flex items-center gap-2 text-sm font-extrabold text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-700 flex-shrink-0" />
                <span>تحذير: يوجد {linkedCount} ملف مرتبط بسجلات حالية</span>
              </div>
              <p className="text-xs text-amber-900/90 leading-relaxed">
                سيتم حفظ نسخة احتياطية من الملفات المرتبطة (آخر 5 إصدارات) قبل
                الحذف ويمكنك استعادتها لاحقاً من سجل الإصدارات.
              </p>
            </div>
          )}

          {/* File Preview List */}
          <div className="rounded-2xl bg-gray-50 border border-gray-200/80 p-4 space-y-2.5">
            <div className="text-xs font-extrabold text-gray-700">
              الملفات المحددة{" "}
              {files.length > 10 && (
                <span className="text-gray-400">
                  (عرض أول 10 من {files.length})
                </span>
              )}
            </div>
            <div className="max-h-44 overflow-y-auto modal-scroll space-y-1.5">
              {files.slice(0, 10).map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-gray-200/80 bg-white px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full flex-shrink-0 ${
                        file.isOrphaned ? "bg-[#06D6A0]" : "bg-[#FFC43D]"
                      }`}
                    />
                    <span
                      className="font-bold text-gray-800 truncate"
                      title={file.path}
                    >
                      {file.originalName || file.path}
                    </span>
                  </div>
                  <span className="font-mono text-gray-500 flex-shrink-0">
                    {formatFileBytes(file.size)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Reason Input */}
          <div>
            <label
              htmlFor="bulk-delete-reason"
              className="block text-xs font-extrabold text-gray-700 mb-1.5"
            >
              سبب الحذف (اختياري)
            </label>
            <textarea
              id="bulk-delete-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="مثال: تنظيف ملفات يتيمة غير مستخدمة..."
              className="w-full rounded-2xl bg-gray-50 border border-gray-200 p-3 text-sm focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] outline-none transition-all"
              rows={2}
              disabled={isDeleting}
            />
          </div>

          {/* Confirmation Checkbox */}
          <label className="flex items-start gap-3 p-4 rounded-2xl border-2 border-[#EF476F]/35 bg-[#EF476F]/[0.05] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={understood}
              onChange={(e) => setUnderstood(e.target.checked)}
              className="mt-0.5 h-5 w-5 rounded accent-[#EF476F] cursor-pointer flex-shrink-0"
              disabled={isDeleting}
            />
            <span className="text-xs sm:text-sm text-gray-800 leading-relaxed">
              <strong>أؤكد فهمي</strong> أن هذه العملية ستحذف{" "}
              <strong>{files.length}</strong> ملف (يُحفظ احتياطياً آخر 5 إصدارات
              للملفات المرتبطة، بينما تُحذف الملفات اليتيمة نهائياً).
            </span>
          </label>
        </div>

        {/* Pinned Footer */}
        <div className="flex-shrink-0 px-6 py-4 border-t border-gray-100 bg-white flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-5 py-2.5 rounded-xl bg-white border-2 border-gray-200 text-gray-700 text-sm font-bold hover:bg-gray-50 transition-colors"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!understood || isDeleting}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#EF476F] to-red-600 text-white text-sm font-bold hover:shadow-lg transition-all inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري الحذف...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                <span>
                  {files.length === 1
                    ? "حذف الملف"
                    : `حذف ${files.length} ملفات`}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
