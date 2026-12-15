"use client";

import achievementsData from "@/data/achievements.json";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

export default function Achievements() {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [isZoomed, setIsZoomed] = useState(false);
  const achievements = achievementsData.achievements;
  const selected =
    selectedIndex !== null ? achievements[selectedIndex] ?? null : null;

  useEffect(() => {
    if (selectedIndex === null) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedIndex(null);
      } else if (e.key === "ArrowRight") {
        setSelectedIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + achievements.length) % achievements.length,
        );
        setIsZoomed(false);
      } else if (e.key === "ArrowLeft") {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % achievements.length,
        );
        setIsZoomed(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedIndex, achievements.length]);

  const closeModal = () => {
    setSelectedIndex(null);
    setIsZoomed(false);
  };

  return (
    <section id="achievements" className="section-padding bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-block px-4 py-2 bg-[#FFC43D]/10 text-[#FFC43D] rounded-full text-sm font-semibold mb-4">
            الشهادات والجوائز
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">
            بعض الشهادات والجوائز
          </h2>
          <p className="text-lg text-gray-600">
            شهادات دولية معتمدة في تدريس اللغة الإنجليزية والتنمية البشرية
          </p>
        </div>

        {/* Achievements Gallery */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {achievements.map((achievement, index) => (
            <div
              key={achievement.id}
              className="group relative bg-gray-100 rounded-2xl overflow-hidden cursor-pointer card-hover"
              onClick={() => {
                setSelectedIndex(index);
                setIsZoomed(false);
              }}
            >
              <div className="aspect-[4/3] relative">
                <Image
                  src={achievement.image}
                  alt={achievement.title}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                  suppressHydrationWarning
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

                {/* Overlay Content */}
                <div className="absolute inset-0 flex flex-col justify-end p-6 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <h3 className="text-white font-bold text-lg mb-1">
                    {achievement.title}
                  </h3>
                  <p className="text-white/80 text-sm">
                    {achievement.description}
                  </p>
                </div>

                {/* Zoom Icon */}
                <div className="absolute top-4 left-4 w-10 h-10 bg-white/90 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <ZoomIn className="w-5 h-5 text-gray-700" />
                </div>
              </div>

              {/* Card Footer */}
              <div className="p-4 bg-white">
                <h3 className="font-bold text-gray-900">{achievement.title}</h3>
                <p className="text-sm text-gray-500 mt-1 line-clamp-1">
                  {achievement.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Lightbox Modal */}
        {selected && selectedIndex !== null && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selected.title}
            className="fixed inset-0 z-50 lightbox-overlay"
            onClick={closeModal}
          >
            {/* Pinned Top Control Bar */}
            <div className="absolute top-4 inset-x-4 z-50 flex items-center justify-between gap-3 pointer-events-none">
              <div className="bg-black/60 backdrop-blur-md text-white px-4 py-2 rounded-full text-sm font-semibold truncate max-w-[65vw]">
                {selected.title} ({selectedIndex + 1} / {achievements.length})
              </div>
              <div className="flex items-center gap-2 pointer-events-auto">
                <button
                  type="button"
                  aria-label={isZoomed ? "تصغير الشهادة" : "تكبير الشهادة"}
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsZoomed((z) => !z);
                  }}
                  className="w-11 h-11 bg-black/60 hover:bg-black/80 backdrop-blur-md rounded-full flex items-center justify-center text-white transition-colors"
                >
                  {isZoomed ? (
                    <ZoomOut className="w-5 h-5" />
                  ) : (
                    <ZoomIn className="w-5 h-5" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label="إغلاق"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeModal();
                  }}
                  className="w-11 h-11 bg-black/60 hover:bg-black/80 backdrop-blur-md rounded-full flex items-center justify-center text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Pinned Previous / Next Navigation */}
            {achievements.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="الشهادة السابقة"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedIndex(
                      (selectedIndex - 1 + achievements.length) %
                        achievements.length,
                    );
                    setIsZoomed(false);
                  }}
                  className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-50 w-11 h-11 bg-black/60 hover:bg-black/80 backdrop-blur-md rounded-full flex items-center justify-center text-white transition-colors"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  aria-label="الشهادة التالية"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedIndex((selectedIndex + 1) % achievements.length);
                    setIsZoomed(false);
                  }}
                  className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-50 w-11 h-11 bg-black/60 hover:bg-black/80 backdrop-blur-md rounded-full flex items-center justify-center text-white transition-colors"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
              </>
            )}

            {/* Inner Scrollable Centering Container */}
            <div className="h-full w-full overflow-y-auto overscroll-contain">
              <div className="min-h-full w-full flex items-center justify-center p-4 pt-20 pb-8">
                <Image
                  src={selected.image}
                  alt={selected.title}
                  width={1600}
                  height={1200}
                  sizes="95vw"
                  suppressHydrationWarning
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsZoomed((z) => !z);
                  }}
                  className={
                    isZoomed
                      ? "w-full max-w-5xl h-auto rounded-xl shadow-2xl cursor-zoom-out"
                      : "max-h-[82vh] max-w-[92vw] w-auto h-auto object-contain rounded-xl shadow-2xl cursor-zoom-in"
                  }
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
