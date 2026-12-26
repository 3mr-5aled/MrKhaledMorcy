"use client";

import type { Lesson, Unit } from "@/types/entities";
import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  type SensorDescriptor,
  type SensorOptions,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  BookOpen,
  ChevronDown,
  ClipboardList,
  FileText,
  GripVertical,
  Layers,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";

function SortableLessonRow({
  lesson,
  index,
  onEdit,
  onDelete,
}: {
  lesson: Lesson;
  index: number;
  onEdit: (lesson: Lesson) => void;
  onDelete: (id: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: lesson.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
  };

  const answersCount = lesson._count?.answers ?? 0;
  const quizzesCount = lesson._count?.quizzes ?? 0;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200/80 bg-white hover:border-[#1B9AAA]/40 px-4 py-3 shadow-2xs transition-all"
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
          <GripVertical className="h-4 w-4" />
        </button>

        <span className="w-7 h-7 rounded-lg bg-gray-100 text-gray-700 text-xs font-extrabold flex items-center justify-center flex-shrink-0">
          {index + 1}
        </span>

        <div className="flex-1 min-w-0">
          <h4 className="font-extrabold text-[#1A1A1A] text-sm truncate">
            {lesson.name}
          </h4>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-extrabold ${
                answersCount > 0
                  ? "bg-[#06D6A0]/15 text-emerald-700"
                  : "bg-gray-100 text-gray-500"
              }`}
            >
              <FileText className="w-3 h-3" />
              {answersCount} إجابة
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-extrabold ${
                quizzesCount > 0
                  ? "bg-[#EF476F]/10 text-[#EF476F]"
                  : "bg-gray-100 text-gray-500"
              }`}
            >
              <ClipboardList className="w-3 h-3" />
              {quizzesCount} اختبار
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        <Link
          href="/admin/answers/new"
          className="px-2.5 py-1.5 rounded-xl bg-[#06D6A0]/15 text-emerald-800 hover:bg-[#06D6A0] hover:text-white text-xs font-extrabold transition-colors"
          title="إضافة إجابة لهذا الدرس"
        >
          + إجابة
        </Link>
        <button
          type="button"
          onClick={() => onEdit(lesson)}
          className="p-2 rounded-xl bg-[#1B9AAA]/10 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white transition-colors"
          title="تعديل الدرس"
          aria-label={`تعديل ${lesson.name}`}
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(lesson.id)}
          className="p-2 rounded-xl bg-[#EF476F]/10 text-[#EF476F] hover:bg-[#EF476F] hover:text-white transition-colors"
          title="حذف الدرس"
          aria-label={`حذف ${lesson.name}`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

interface LessonUnitGroupCardProps {
  unit: Unit;
  unitLessons: Lesson[];
  collapsed: boolean;
  isSelectedTarget: boolean;
  showInlineAdd: boolean;
  inlineLessonName: string;
  isQuickAdding: boolean;
  sensors: SensorDescriptor<SensorOptions>[];
  onToggleHeader: () => void;
  onToggleCollapse: () => void;
  onToggleInlineAdd: () => void;
  onInlineNameChange: (value: string) => void;
  onInlineSubmit: (e: React.FormEvent) => void;
  onCancelInlineAdd: () => void;
  onDragEnd: (event: DragEndEvent) => void;
  onEditLesson: (lesson: Lesson) => void;
  onDeleteLesson: (id: string) => void;
}

export function LessonUnitGroupCard({
  unit,
  unitLessons,
  collapsed,
  isSelectedTarget,
  showInlineAdd,
  inlineLessonName,
  isQuickAdding,
  sensors,
  onToggleHeader,
  onToggleCollapse,
  onToggleInlineAdd,
  onInlineNameChange,
  onInlineSubmit,
  onCancelInlineAdd,
  onDragEnd,
  onEditLesson,
  onDeleteLesson,
}: LessonUnitGroupCardProps) {
  return (
    <section
      className={`bg-white rounded-3xl border shadow-sm overflow-hidden transition-all ${
        isSelectedTarget
          ? "border-[#1B9AAA]/45 ring-1 ring-[#1B9AAA]/15"
          : "border-gray-100"
      }`}
    >
      <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 bg-white hover:bg-gray-50/70 transition-colors">
        <button
          type="button"
          onClick={onToggleHeader}
          aria-expanded={!collapsed}
          className="flex-1 min-w-0 flex items-center gap-3 text-right"
        >
          <span className="w-9 h-9 rounded-xl bg-[#1B9AAA]/12 text-[#1B9AAA] flex items-center justify-center flex-shrink-0">
            <Layers className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-extrabold text-[#1A1A1A] text-sm sm:text-base truncate">
                {unit.name}
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-[#1B9AAA]/10 text-[#1B9AAA] text-xs font-extrabold">
                {unitLessons.length} درس
              </span>
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">
              {collapsed
                ? "اضغط لفتح وعرض الدروس"
                : "اسحب الدروس لإعادة ترتيبها داخل الوحدة"}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={onToggleInlineAdd}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 transition-colors ${
              showInlineAdd
                ? "bg-[#1B9AAA] text-white"
                : "bg-[#1B9AAA]/10 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white"
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة درس هنا</span>
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="w-8 h-8 rounded-xl bg-gray-100 text-gray-600 hover:bg-gray-200 flex items-center justify-center transition-colors"
            aria-label={collapsed ? "فتح الوحدة" : "طي الوحدة"}
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform ${
                collapsed ? "" : "rotate-180"
              }`}
            />
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="px-5 pb-5 pt-3 border-t border-gray-100 bg-gray-50/40 space-y-3">
          {showInlineAdd && (
            <form
              onSubmit={onInlineSubmit}
              className="flex flex-col sm:flex-row gap-2 p-2 rounded-2xl bg-white border-2 border-[#1B9AAA]/30 shadow-2xs"
            >
              <input
                type="text"
                autoFocus
                value={inlineLessonName}
                onChange={(e) => onInlineNameChange(e.target.value)}
                placeholder={`اسم الدرس الجديد تحت «${unit.name}»...`}
                className="flex-1 px-3.5 py-2 bg-gray-50 focus:bg-white rounded-xl text-sm font-semibold border border-gray-200 outline-none focus:ring-2 focus:ring-[#1B9AAA]"
                disabled={isQuickAdding}
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  disabled={!inlineLessonName.trim() || isQuickAdding}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white text-xs font-extrabold inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>حفظ</span>
                </button>
                <button
                  type="button"
                  onClick={onCancelInlineAdd}
                  className="px-3 py-2 rounded-xl bg-gray-100 text-gray-600 text-xs font-bold hover:bg-gray-200"
                >
                  إلغاء
                </button>
              </div>
            </form>
          )}

          {unitLessons.length > 0 ? (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={onDragEnd}
            >
              <SortableContext
                items={unitLessons.map((l) => l.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2">
                  {unitLessons.map((lesson, idx) => (
                    <SortableLessonRow
                      key={lesson.id}
                      lesson={lesson}
                      index={idx}
                      onEdit={onEditLesson}
                      onDelete={onDeleteLesson}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          ) : (
            <div className="py-6 text-center rounded-2xl bg-white border border-dashed border-gray-200">
              <BookOpen className="w-6 h-6 text-gray-300 mx-auto mb-1" />
              <p className="text-xs font-bold text-gray-400">
                لا توجد دروس في هذه الوحدة بعد — اضغط «إضافة درس هنا» لإضافة أول
                درس
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
