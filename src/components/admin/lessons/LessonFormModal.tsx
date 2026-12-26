"use client";

import { groupGradesByStage } from "@/lib/stageGrouping";
import type { Grade, Unit } from "@/types/entities";
import { BookOpen, Save, X } from "lucide-react";
import { useEffect, useMemo } from "react";

interface LessonFormModalProps {
  isEditing: boolean;
  formData: { name: string; gradeId: string; unitId: string };
  setFormData: React.Dispatch<
    React.SetStateAction<{ name: string; gradeId: string; unitId: string }>
  >;
  grades: Grade[];
  units: Unit[];
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function LessonFormModal({
  isEditing,
  formData,
  setFormData,
  grades,
  units,
  onSubmit,
  onClose,
}: LessonFormModalProps) {
  const stageGroups = useMemo(() => groupGradesByStage(grades), [grades]);
  const gradeUnits = useMemo(
    () =>
      formData.gradeId
        ? units
            .filter((u) => u.gradeId === formData.gradeId)
            .sort((a, b) => a.order - b.order)
        : [],
    [units, formData.gradeId],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "تعديل الدرس" : "إضافة درس جديد"}
    >
      <div
        className="w-full max-w-md max-h-[90vh] overflow-hidden flex flex-col rounded-3xl bg-white shadow-2xl border border-gray-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-shrink-0 flex items-center justify-between gap-3 px-6 py-4 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold">
                {isEditing ? "تعديل الدرس" : "إضافة درس جديد"}
              </h2>
              <p className="text-xs text-white/85">
                حدّد اسم الدرس والصف والوحدة التابع لها
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white hover:bg-white/20 transition-colors"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto modal-scroll p-6 space-y-4">
            <div>
              <label
                htmlFor="lesson-name-input"
                className="block text-xs font-extrabold text-gray-700 mb-1.5"
              >
                اسم الدرس *
              </label>
              <input
                id="lesson-name-input"
                type="text"
                value={formData.name}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="مثال: Lesson 1 & 2 — Vocabulary"
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-semibold text-[#1A1A1A] focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] outline-none transition-all"
                required
              />
            </div>

            <div>
              <label
                htmlFor="lesson-grade-select"
                className="block text-xs font-extrabold text-gray-700 mb-1.5"
              >
                المرحلة الدراسية *
              </label>
              <select
                id="lesson-grade-select"
                value={formData.gradeId}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    gradeId: e.target.value,
                    unitId: "",
                  }))
                }
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-semibold text-[#1A1A1A] focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] outline-none transition-all"
                required
              >
                <option value="">اختر المرحلة</option>
                {stageGroups.map(({ stage, items }) => (
                  <optgroup key={stage} label={stage}>
                    {items.map((grade) => (
                      <option key={grade.id} value={grade.id}>
                        {grade.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="lesson-unit-select"
                className="block text-xs font-extrabold text-gray-700 mb-1.5"
              >
                الوحدة *
              </label>
              <select
                id="lesson-unit-select"
                value={formData.unitId}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, unitId: e.target.value }))
                }
                disabled={!formData.gradeId}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-semibold text-[#1A1A1A] focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] outline-none transition-all disabled:opacity-50"
                required
              >
                <option value="">اختر الوحدة</option>
                {gradeUnits.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex-shrink-0 px-6 py-4 border-t border-gray-100 bg-white flex items-center gap-3">
            <button
              type="submit"
              className="flex-1 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-5 py-3 rounded-xl font-bold hover:shadow-lg transition-all inline-flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{isEditing ? "تحديث الدرس" : "إضافة الدرس"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3 bg-white border-2 border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-50 transition-all"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
