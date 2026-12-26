"use client";

import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { useEffect } from "react";

interface ConfirmDeleteDialogProps {
  title: string;
  description: string;
  details?: Array<{ label: string; value: string }>;
  confirmLabel: string;
  isDeleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDeleteDialog({
  title,
  description,
  details,
  confirmLabel,
  isDeleting,
  onConfirm,
  onCancel,
}: ConfirmDeleteDialogProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDeleting, onCancel]);

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => !isDeleting && onCancel()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
    >
      <div
        className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-gray-100 overflow-hidden animate-fadeInUp"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#EF476F]/12 text-[#EF476F] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-8 h-8" />
          </div>

          <div className="space-y-1.5">
            <h3
              id="confirm-delete-title"
              className="text-xl font-extrabold text-[#1A1A1A]"
            >
              {title}
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              {description}
            </p>
          </div>

          {details && details.length > 0 && (
            <div className="bg-gray-50 rounded-2xl border border-gray-100 p-3.5 text-right space-y-1.5">
              {details.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-semibold text-gray-500">
                    {row.label}
                  </span>
                  <span className="font-extrabold text-[#1A1A1A] truncate">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={isDeleting}
              className="flex-1 py-3 px-4 rounded-2xl border border-gray-200 bg-white text-gray-700 font-bold text-sm hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isDeleting}
              className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-[#EF476F] to-red-600 text-white font-bold text-sm hover:shadow-lg transition-all inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isDeleting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              <span>{isDeleting ? "جاري الحذف..." : confirmLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
