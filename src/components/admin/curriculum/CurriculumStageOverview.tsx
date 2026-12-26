"use client";

import type { StageGroup } from "@/lib/stageGrouping";
import type { Grade } from "@/types/entities";
import { ChevronDown, Pin } from "lucide-react";
import type { ReactNode } from "react";

interface CurriculumStageOverviewProps {
  pinnedGrades: Grade[];
  stageGroups: StageGroup<Grade>[];
  collapsedStages: Record<string, boolean>;
  onToggleStage: (stage: string) => void;
  getStageBadgeLabel: (stageGrades: Grade[]) => string;
  renderGradeCard: (grade: Grade) => ReactNode;
}

export function CurriculumStageOverview({
  pinnedGrades,
  stageGroups,
  collapsedStages,
  onToggleStage,
  getStageBadgeLabel,
  renderGradeCard,
}: CurriculumStageOverviewProps) {
  return (
    <div className="space-y-5">
      {pinnedGrades.length > 0 && (
        <section className="bg-white rounded-3xl border border-[#FFC43D]/45 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#FFC43D]/25 text-amber-800 flex items-center justify-center">
                <Pin className="w-4 h-4 fill-current" />
              </span>
              <h2 className="font-extrabold text-[#1A1A1A] text-base">
                المراحل المثبتة (وصول سريع)
              </h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#FFC43D]/20 text-amber-900 text-xs font-extrabold">
              {pinnedGrades.length}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {pinnedGrades.map((grade) => renderGradeCard(grade))}
          </div>
        </section>
      )}

      {stageGroups.map(({ stage, meta, items: stageGrades }) => {
        const collapsed = Boolean(collapsedStages[stage]);

        return (
          <section
            key={stage}
            className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden"
          >
            <button
              type="button"
              onClick={() => onToggleStage(stage)}
              aria-expanded={!collapsed}
              className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-gray-50/70 transition-colors text-right"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: meta.dotColor }}
                />
                <h2 className="font-extrabold text-[#1A1A1A] text-base">
                  {stage}
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${meta.badgeClass}`}
                >
                  {getStageBadgeLabel(stageGrades)}
                </span>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-gray-400 transition-transform ${
                  collapsed ? "" : "rotate-180"
                }`}
              />
            </button>

            {!collapsed && (
              <div className="px-5 pb-5 pt-2 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {stageGrades.map((grade) => renderGradeCard(grade))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
