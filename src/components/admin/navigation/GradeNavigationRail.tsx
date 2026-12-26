"use client";

import { FilterRailSection } from "@/components/admin/navigation/FilterRailSection";
import { groupGradesByStage } from "@/lib/stageGrouping";
import type { Grade } from "@/types/entities";
import { GraduationCap, Layers, Pin } from "lucide-react";
import { useMemo } from "react";

interface GradeNavigationRailProps {
  grades: Grade[];
  selectedGradeId: string;
  onSelectGrade: (gradeId: string) => void;
  getCount: (gradeId: string) => number;
  totalCount: number;
  allLabel?: string;
  pinnedIds: readonly string[];
  onTogglePin: (gradeId: string) => void;
}

export function GradeNavigationRail({
  grades,
  selectedGradeId,
  onSelectGrade,
  getCount,
  totalCount,
  allLabel = "جميع المراحل",
  pinnedIds,
  onTogglePin,
}: GradeNavigationRailProps) {
  const stageGroups = useMemo(() => groupGradesByStage(grades), [grades]);

  const pinnedGrades = useMemo(() => {
    const byId = new Map(grades.map((g) => [g.id, g]));
    return pinnedIds
      .map((id) => byId.get(id))
      .filter((g): g is Grade => Boolean(g));
  }, [grades, pinnedIds]);

  const renderGradeRow = (grade: Grade, inPinnedSection = false) => {
    const active = selectedGradeId === grade.id;
    const pinned = pinnedIds.includes(grade.id);
    const count = getCount(grade.id);

    return (
      <div
        key={`${inPinnedSection ? "pinned" : "stage"}-${grade.id}`}
        className={`group flex items-center gap-1 rounded-xl p-1 transition-all ${
          active
            ? "bg-[#1B9AAA]/12 border border-[#1B9AAA]/50 shadow-2xs"
            : inPinnedSection
              ? "bg-white hover:bg-[#FFC43D]/10 border border-[#FFC43D]/35 shadow-2xs"
              : "bg-white hover:bg-white border border-gray-200/80 hover:border-[#1B9AAA]/40 shadow-2xs"
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectGrade(grade.id)}
          className="flex-1 min-w-0 px-2 py-1.5 flex items-center justify-between gap-2 text-right"
        >
          <span className="flex items-center gap-2 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
              style={{ backgroundColor: grade.color || "#1B9AAA" }}
            />
            <span
              className={`text-xs font-extrabold truncate ${
                active ? "text-[#1B9AAA]" : "text-gray-800"
              }`}
            >
              {grade.name}
            </span>
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold flex-shrink-0 ${
              active
                ? "bg-[#1B9AAA] text-white"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            {count}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onTogglePin(grade.id)}
          className={`p-1.5 rounded-lg transition-colors flex-shrink-0 ${
            pinned
              ? "text-amber-600 bg-[#FFC43D]/25 hover:bg-[#FFC43D]/40"
              : "text-gray-300 hover:text-amber-600 hover:bg-[#FFC43D]/20 opacity-70 group-hover:opacity-100"
          }`}
          title={pinned ? "إلغاء تثبيت المرحلة" : "تثبيت المرحلة للوصول السريع"}
          aria-label={
            pinned ? `إلغاء تثبيت ${grade.name}` : `تثبيت ${grade.name}`
          }
        >
          <Pin className={`w-3.5 h-3.5 ${pinned ? "fill-current" : ""}`} />
        </button>
      </div>
    );
  };

  return (
    <aside className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4 space-y-3.5">
      {/* All Grades Button */}
      <button
        type="button"
        onClick={() => onSelectGrade("")}
        className={`w-full px-4 py-3 rounded-2xl text-sm font-extrabold flex items-center justify-between transition-all ${
          !selectedGradeId
            ? "bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white shadow-sm"
            : "bg-gray-50 text-gray-700 hover:bg-gray-100"
        }`}
      >
        <span className="flex items-center gap-2">
          <Layers className="w-4 h-4" />
          <span>{allLabel}</span>
        </span>
        <span
          className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
            !selectedGradeId
              ? "bg-white/20 text-white"
              : "bg-white text-gray-600 border border-gray-200"
          }`}
        >
          {totalCount}
        </span>
      </button>

      {/* Pinned Grades Section */}
      {pinnedGrades.length > 0 ? (
        <FilterRailSection
          title="المراحل المثبتة"
          count={pinnedGrades.length}
          icon={<Pin className="w-3.5 h-3.5 fill-current" />}
          iconBgClassName="bg-amber-500"
          headerClassName="bg-[#FFC43D]/25 text-amber-950 border-[#FFC43D]/40"
          containerClassName="border-[#FFC43D]/55 bg-[#FFC43D]/[0.06]"
        >
          {pinnedGrades.map((grade) => renderGradeRow(grade, true))}
        </FilterRailSection>
      ) : (
        <div className="px-3 py-2.5 rounded-2xl bg-gray-50 border border-dashed border-gray-200 flex items-center gap-2 text-[11px] font-semibold text-gray-500">
          <Pin className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
          <span>اضغط على أيقونة الدبوس بجانب أي صف لتثبيته بالأعلى</span>
        </div>
      )}

      {/* Collapsible Stage Groups (Expanded by default) */}
      <div className="space-y-3">
        {stageGroups.map(({ stage, meta, items }) => (
          <FilterRailSection
            key={stage}
            title={stage}
            count={items.length}
            icon={<GraduationCap className="w-3.5 h-3.5" />}
            iconBgColor={meta.dotColor}
            headerClassName={meta.headerClass}
            collapsible
          >
            {items.map((grade) => renderGradeRow(grade, false))}
          </FilterRailSection>
        ))}
      </div>
    </aside>
  );
}
