"use client";

import {
  formatFileBytes,
  formatFileDate,
  type FileRecord,
} from "@/hooks/useFiles";
import showToast from "@/lib/toast";
import { History, Loader2, RotateCcw, X } from "lucide-react";
import { useEffect, useState } from "react";

interface VersionDetail {
  id: string;
  versionNumber: number;
  size?: number | null;
  changeReason?: string | null;
  createdAt: string;
  creator?: { id: string; name: string | null; email: string } | null;
}

interface VersionsModalProps {
  selectedFileForVersions: FileRecord | null;
  onClose: () => void;
  fetchFiles: () => void;
}

export default function VersionsModal({
  selectedFileForVersions,
  onClose,
  fetchFiles,
}: VersionsModalProps) {
  const [versions, setVersions] = useState<VersionDetail[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(true);
  const [restoringVersion, setRestoringVersion] = useState<number | null>(null);

  useEffect(() => {
    if (!selectedFileForVersions) return;
    const controller = new AbortController();

    void (async () => {
      try {
        const res = await fetch(
          `/api/files/${selectedFileForVersions.id}/versions`,
          { signal: controller.signal },
        );
        if (!res.ok) throw new Error("Failed to load versions");
        const data = await res.json();
        if (!controller.signal.aborted) {
          setVersions(Array.isArray(data.file?.versions) ? data.file.versions : []);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        showToast.error("فشل تحميل سجل الإصدارات");
      } finally {
        if (!controller.signal.aborted) {
          setLoadingVersions(false);
        }
      }
    })();

    return () => controller.abort();
  }, [selectedFileForVersions]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && restoringVersion === null) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, restoringVersion]);

  if (!selectedFileForVersions) return null;

  const handleRestore = async (versionNumber: number) => {
    if (restoringVersion !== null) return;
    setRestoringVersion(versionNumber);
    try {
      const res = await fetch(
        `/api/files/${selectedFileForVersions.id}/versions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ versionNumber }),
        },
      );
      if (!res.ok) throw new Error("Failed to restore");
      showToast.success("تم استعادة الإصدار بنجاح");
      onClose();
      fetchFiles();
    } catch {
      showToast.error("فشل استعادة الإصدار");
    } finally {
      setRestoringVersion(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={() => restoringVersion === null && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="إصدارات الملف"
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col rounded-3xl bg-white shadow-2xl border border-gray-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Brand Gradient Header */}
        <div className="flex-shrink-0 flex items-center justify-between gap-3 px-6 py-4 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center flex-shrink-0">
              <History className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold">إصدارات الملف</h2>
              <p className="text-xs text-white/85 truncate">
                {selectedFileForVersions.originalName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={restoringVersion !== null}
            className="p-2 rounded-xl text-white hover:bg-white/20 transition-colors disabled:opacity-50"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto modal-scroll p-6 space-y-4">
          <div className="rounded-2xl bg-gray-50 border border-gray-200/80 p-4 space-y-1">
            <div className="text-xs font-extrabold text-gray-500">
              المسار الحالي للملف
            </div>
            <div className="text-sm font-extrabold text-[#1A1A1A] break-words">
              {selectedFileForVersions.originalName}
            </div>
            <div
              dir="ltr"
              className="text-xs text-gray-500 font-mono truncate"
            >
              {selectedFileForVersions.path}
            </div>
          </div>

          {loadingVersions ? (
            <div className="py-10 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#1B9AAA]" />
            </div>
          ) : versions.length === 0 ? (
            <p className="text-center py-8 text-sm font-bold text-gray-500">
              لا توجد إصدارات سابقة لهذا الملف
            </p>
          ) : (
            <div className="space-y-2.5">
              {versions.map((version) => (
                <div
                  key={version.id}
                  className="rounded-2xl border border-gray-200/80 bg-gray-50/60 hover:bg-white p-4 transition-all flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#1B9AAA]/12 text-[#1B9AAA] text-xs font-extrabold">
                        إصدار {version.versionNumber}
                      </span>
                      {typeof version.size === "number" && version.size > 0 && (
                        <span className="text-xs font-mono font-bold text-gray-500">
                          {formatFileBytes(version.size)}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500">
                      {formatFileDate(version.createdAt)}
                      {version.creator?.name ? ` • ${version.creator.name}` : ""}
                    </div>
                    {version.changeReason && (
                      <div className="text-xs text-gray-600 mt-1">
                        {version.changeReason}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRestore(version.versionNumber)}
                    disabled={restoringVersion !== null}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white text-xs font-extrabold hover:shadow-md transition-all inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {restoringVersion === version.versionNumber ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {restoringVersion === version.versionNumber
                        ? "جاري الاستعادة..."
                        : "استعادة"}
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex-shrink-0 px-6 py-3.5 border-t border-gray-100 bg-white flex justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={restoringVersion !== null}
            className="px-5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-extrabold transition-colors"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
}
