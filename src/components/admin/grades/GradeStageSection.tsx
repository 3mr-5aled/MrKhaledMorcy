"use client";

import type { StageMeta } from "@/lib/stageGrouping";
import type { Grade } from "@/types/entities";
import {
  ChevronDown,
  ClipboardList,
  FileText,
  GraduationCap,
  Layers,
  Pencil,
  Trash2,
} from "lucide-react";

interface GradeStageSectionProps {
  stage: string;
  meta: StageMeta;
  grades: Grade[];
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onEdit: (grade: Grade) => void;
  onRequestDelete: (gradeId: string) => void;
}

export function GradeStageSection({
  stage,
  meta,
  grades,
  isCollapsed,
  onToggleCollapse,
  onEdit,
  onRequestDelete,
}: GradeStageSectionProps) {
  const totalUnits = grades.reduce((sum, g) => sum + (g._count?.units ?? 0), 0);

  return (
    <section className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!isCollapsed}
        className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 hover:bg-gray-50/80 transition-colors text-right"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-xs flex-shrink-0"
            style={{ backgroundColor: meta.dotColor }}
          >
            <GraduationCap className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-[#1A1A1A]">
                {stage}
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${meta.badgeClass}`}
              >
                {grades.length} صف
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              إجمالي {totalUnits} وحدة دراسية
            </p>
          </div>
        </div>

        <span
          className={`w-9 h-9 rounded-xl bg-gray-100 text-gray-600 flex items-center justify-center transition-transform duration-200 flex-shrink-0 ${
            isCollapsed ? "" : "rotate-180"
          }`}
        >
          <ChevronDown className="w-5 h-5" />
        </span>
      </button>

      {!isCollapsed && (
        <div className="px-5 sm:px-6 pb-6 pt-2 border-t border-gray-100">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-3">
            {grades.map((grade) => {
              const gradeColor = grade.color || "#1B9AAA";
              return (
                <div
                  key={grade.id}
                  onClick={() => onEdit(grade)}
                  className="group relative bg-gray-50/70 hover:bg-white rounded-2xl p-5 border border-gray-200/80 hover:border-[#1B9AAA]/40 hover:shadow-md transition-all cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-12 h-12 rounded-full flex items-center justify-center text-white font-extrabold text-base shadow-sm border-2 border-white ring-1 ring-black/5 flex-shrink-0"
                        style={{ backgroundColor: gradeColor }}
                        title={`الترتيب: ${grade.order}`}
                      >
                        {grade.order}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-base font-extrabold text-[#1A1A1A] group-hover:text-[#1B9AAA] transition-colors truncate">
                          {grade.name}
                        </h3>
                        <p className="text-xs text-gray-500 truncate">
                          {grade.stage}
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1.5 flex-shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onEdit(grade)}
                        className="p-2 rounded-xl bg-[#1B9AAA]/12 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white transition-colors"
                        title="تعديل المرحلة"
                        aria-label={`تعديل ${grade.name}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDelete(grade.id)}
                        className="p-2 rounded-xl bg-[#EF476F]/12 text-[#EF476F] hover:bg-[#EF476F] hover:text-white transition-colors"
                        title="حذف المرحلة"
                        aria-label={`حذف ${grade.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-200/70">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-200/80 text-xs font-bold text-gray-700">
                      <Layers className="w-3.5 h-3.5 text-[#1B9AAA]" />
                      {grade._count?.units ?? 0} وحدة
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-200/80 text-xs font-bold text-gray-700">
                      <FileText className="w-3.5 h-3.5 text-[#06D6A0]" />
                      {grade._count?.answers ?? 0} إجابة
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-200/80 text-xs font-bold text-gray-700">
                      <ClipboardList className="w-3.5 h-3.5 text-[#EF476F]" />
                      {grade._count?.quizzes ?? 0} اختبار
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
