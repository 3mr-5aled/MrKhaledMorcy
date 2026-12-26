import React, { useState } from "react";
import { toast } from "react-hot-toast";
import { FileRecord } from "@/hooks/useFiles";
import { X } from "lucide-react";

interface VersionsModalProps {
  selectedFileForVersions: FileRecord | null;
  onClose: () => void;
  fetchFiles: () => void;
  formatDate: (date: string) => string;
}

export default function VersionsModal({
  selectedFileForVersions,
  onClose,
  fetchFiles,
  formatDate,
}: VersionsModalProps) {
  const [restoringVersion, setRestoringVersion] = useState<number | null>(null);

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
      toast.success("تم استعادة الإصدار بنجاح");
      onClose();
      fetchFiles();
    } catch {
      toast.error("فشل استعادة الإصدار");
    } finally {
      setRestoringVersion(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900">
            📚 إصدارات الملف
          </h2>
          <button
            onClick={onClose}
            disabled={restoringVersion !== null}
            className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 transition-colors disabled:opacity-50"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="mb-4 rounded-2xl bg-gray-50 p-4">
          <div className="text-sm text-gray-600">الملف الحالي:</div>
          <div className="mt-1 font-bold text-gray-900">
            {selectedFileForVersions.originalName}
          </div>
          <div className="mt-1 text-xs text-gray-500 font-mono">
            {selectedFileForVersions.path}
          </div>
        </div>
        <div className="space-y-3">
          {selectedFileForVersions.versions.length === 0 ? (
            <p className="text-center py-6 text-gray-500">
              لا توجد إصدارات سابقة للملف
            </p>
          ) : (
            selectedFileForVersions.versions.map((version) => (
              <div
                key={version.id}
                className="rounded-2xl border border-gray-200 p-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-gray-900">
                      إصدار {version.versionNumber}
                    </div>
                    <div className="text-sm text-gray-500 mt-1">
                      {formatDate(version.createdAt)}
                    </div>
                  </div>
                  <button
                    onClick={() => handleRestore(version.versionNumber)}
                    disabled={restoringVersion !== null}
                    className="rounded-xl bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] px-4 py-2 text-sm text-white hover:shadow-lg font-semibold transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {restoringVersion === version.versionNumber
                      ? "جاري الاستعادة..."
                      : "استعادة"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
