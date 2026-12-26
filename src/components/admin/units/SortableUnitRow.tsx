"use client";

import type { Unit } from "@/types/entities";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  BookOpen,
  ClipboardList,
  FileText,
  GripVertical,
  Pencil,
  Trash2,
} from "lucide-react";
import Link from "next/link";

interface SortableUnitRowProps {
  unit: Unit;
  index: number;
  onEdit: (unit: Unit) => void;
  onDelete: (id: string) => void;
}

export function SortableUnitRow({
  unit,
  index,
  onEdit,
  onDelete,
}: SortableUnitRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: unit.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200/80 bg-gray-50/60 hover:bg-white hover:border-[#1B9AAA]/40 p-4 shadow-2xs hover:shadow-sm transition-all"
    >
      <div className="flex flex-1 items-center gap-3 min-w-0">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab touch-none text-gray-400 hover:text-gray-600 active:cursor-grabbing p-1 flex-shrink-0"
          title="اسحب لإعادة الترتيب"
          aria-label="اسحب لإعادة الترتيب"
        >
          <GripVertical className="h-5 w-5" />
        </button>

        <span className="w-8 h-8 rounded-xl bg-white border border-gray-200 text-xs font-extrabold text-gray-700 flex items-center justify-center flex-shrink-0">
          {index + 1}
        </span>

        <div className="flex-1 min-w-0">
          <h3 className="font-extrabold text-[#1A1A1A] text-sm sm:text-base truncate">
            {unit.name}
          </h3>
          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#1B9AAA]/10 text-[#1B9AAA] text-xs font-extrabold">
              <BookOpen className="w-3.5 h-3.5" />
              {unit._count?.lessons ?? 0} درس
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#06D6A0]/15 text-emerald-700 text-xs font-extrabold">
              <FileText className="w-3.5 h-3.5" />
              {unit._count?.answers ?? 0} إجابة
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#EF476F]/10 text-[#EF476F] text-xs font-extrabold">
              <ClipboardList className="w-3.5 h-3.5" />
              {unit._count?.quizzes ?? 0} اختبار
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        <Link
          href={`/admin/lessons?gradeId=${encodeURIComponent(unit.gradeId)}&unitId=${encodeURIComponent(unit.id)}`}
          className="px-3 py-2 rounded-xl bg-[#1B9AAA]/10 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>الدروس</span>
        </Link>
        <button
          type="button"
          onClick={() => onEdit(unit)}
          className="p-2 rounded-xl bg-gray-100 text-gray-700 hover:bg-[#1B9AAA] hover:text-white transition-colors"
          title="تعديل الوحدة"
          aria-label={`تعديل ${unit.name}`}
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(unit.id)}
          className="p-2 rounded-xl bg-[#EF476F]/10 text-[#EF476F] hover:bg-[#EF476F] hover:text-white transition-colors"
          title="حذف الوحدة"
          aria-label={`حذف ${unit.name}`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
