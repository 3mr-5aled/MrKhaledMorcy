"use client";

import type { Grade } from "@/types/entities";
import { Pin } from "lucide-react";

interface CurriculumGradeOverviewCardProps {
  grade: Grade;
  count: number;
  countTitle: string;
  subtitle: string;
  footerText: string;
  pinned: boolean;
  onSelect: () => void;
  onTogglePin: () => void;
}

export function CurriculumGradeOverviewCard({
  grade,
  count,
  countTitle,
  subtitle,
  footerText,
  pinned,
  onSelect,
  onTogglePin,
}: CurriculumGradeOverviewCardProps) {
  return (
    <div
      onClick={onSelect}
      className="group p-4 rounded-2xl bg-gray-50/70 hover:bg-white border border-gray-200/80 hover:border-[#1B9AAA]/45 hover:shadow-md text-right transition-all cursor-pointer space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-8 h-8 rounded-full text-white text-xs font-extrabold flex items-center justify-center flex-shrink-0 shadow-xs"
            style={{ backgroundColor: grade.color || "#1B9AAA" }}
            title={countTitle}
          >
            {count}
          </span>
          <div className="min-w-0">
            <h3 className="font-extrabold text-sm text-[#1A1A1A] group-hover:text-[#1B9AAA] transition-colors truncate">
              {grade.name}
            </h3>
            <p className="text-[11px] text-gray-500">{subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTogglePin();
          }}
          className={`p-1.5 rounded-lg transition-colors flex-shrink-0 ${
            pinned
              ? "text-amber-600 bg-[#FFC43D]/25 hover:bg-[#FFC43D]/40"
              : "text-gray-300 hover:text-amber-600 hover:bg-[#FFC43D]/20"
          }`}
          title={pinned ? "إلغاء تثبيت المرحلة" : "تثبيت للوصول السريع"}
          aria-label={
            pinned ? `إلغاء تثبيت ${grade.name}` : `تثبيت ${grade.name}`
          }
        >
          <Pin className={`w-4 h-4 ${pinned ? "fill-current" : ""}`} />
        </button>
      </div>

      <p className="text-xs text-gray-500 truncate pt-2 border-t border-gray-200/70">
        {footerText}
      </p>
    </div>
  );
}
