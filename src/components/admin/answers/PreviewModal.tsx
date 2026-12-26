"use client";

import type { PreviewState } from "@/hooks/useAnswers";
import { toSafeHref } from "@/lib/urlSafety";
import { X, ExternalLink } from "lucide-react";

interface PreviewModalProps {
  state: PreviewState;
  onClose: () => void;
  getYouTubeEmbedUrl: (url: string) => string;
}

export function PreviewModal({
  state,
  onClose,
  getYouTubeEmbedUrl,
}: PreviewModalProps) {
  if (!state.show) return null;

  const safePdfUrl = state.type === "PDF" ? toSafeHref(state.url) : null;
  const safeYoutubeUrl =
    state.type === "YOUTUBE" && state.url
      ? getYouTubeEmbedUrl(state.url)
      : "";
  const previewImages =
    state.type === "IMAGE"
      ? state.images.length > 0
        ? state.images
        : state.url
          ? [state.url]
          : []
      : [];

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0]">
          <h3 className="text-xl font-bold text-white">{state.title}</h3>
          <button
            onClick={onClose}
            className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-80px)]">
          {state.type === "PDF" && safePdfUrl && (
            <div className="space-y-4">
              <div className="flex gap-3">
                <a
                  href={safePdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-6 py-3 rounded-xl hover:shadow-lg transition-all font-semibold text-center flex items-center justify-center gap-2"
                >
                  <ExternalLink className="w-5 h-5" />
                  فتح في نافذة جديدة
                </a>
              </div>
              <iframe
                src={safePdfUrl}
                className="w-full h-[70vh] border-2 border-gray-200 rounded-xl"
                title="PDF Preview"
              />
            </div>
          )}

          {state.type === "IMAGE" && previewImages.length > 0 && (
            <div className="space-y-4">
              <div className="text-sm font-semibold text-gray-700 bg-gray-100 px-4 py-2 rounded-lg">
                عدد الصور: {previewImages.length}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {previewImages.map((imagePath, index) => {
                  const safeImg = toSafeHref(imagePath);
                  if (!safeImg) return null;
                  return (
                    <div
                      key={index}
                      className="relative group bg-gray-50 border-2 border-gray-200 rounded-xl overflow-hidden hover:shadow-lg transition-all"
                    >
                      <img
                        src={safeImg}
                        alt={`صورة ${index + 1}`}
                        className="w-full h-auto object-contain max-h-96"
                      />
                      <div className="absolute top-2 right-2 bg-black/70 text-white px-3 py-1 rounded-lg text-sm font-semibold">
                        {index + 1} / {previewImages.length}
                      </div>
                      <a
                        href={safeImg}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="absolute bottom-2 left-2 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-4 py-2 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity shadow-lg flex items-center gap-2"
                      >
                        <ExternalLink className="w-4 h-4" />
                        فتح
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {state.type === "YOUTUBE" && safeYoutubeUrl && (
            <div className="space-y-4">
              <iframe
                src={safeYoutubeUrl}
                className="w-full h-[60vh] border-2 border-gray-200 rounded-xl"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                title="YouTube Video Preview"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
