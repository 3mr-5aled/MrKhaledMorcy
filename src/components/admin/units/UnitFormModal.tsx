"use client";

import { groupGradesByStage } from "@/lib/stageGrouping";
import type { Grade } from "@/types/entities";
import { Layers, Save, X } from "lucide-react";
import { useEffect, useMemo } from "react";

interface UnitFormModalProps {
  isEditing: boolean;
  formData: { name: string; gradeId: string };
  setFormData: React.Dispatch<
    React.SetStateAction<{ name: string; gradeId: string }>
  >;
  grades: Grade[];
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function UnitFormModal({
  isEditing,
  formData,
  setFormData,
  grades,
  onSubmit,
  onClose,
}: UnitFormModalProps) {
  const stageGroups = useMemo(() => groupGradesByStage(grades), [grades]);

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
      aria-label={isEditing ? "تعديل الوحدة" : "إضافة وحدة جديدة"}
    >
      <div
        className="w-full max-w-md max-h-[90vh] overflow-hidden flex flex-col rounded-3xl bg-white shadow-2xl border border-gray-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-shrink-0 flex items-center justify-between gap-3 px-6 py-4 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold">
                {isEditing ? "تعديل الوحدة" : "إضافة وحدة جديدة"}
              </h2>
              <p className="text-xs text-white/85">
                حدّد اسم الوحدة والصف الدراسي المرتبط بها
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
                htmlFor="unit-name-input"
                className="block text-xs font-extrabold text-gray-700 mb-1.5"
              >
                اسم الوحدة *
              </label>
              <input
                id="unit-name-input"
                type="text"
                value={formData.name}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="مثال: Unit 1 — Getting Away"
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-semibold text-[#1A1A1A] focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] outline-none transition-all"
                required
              />
            </div>

            <div>
              <label
                htmlFor="unit-grade-select"
                className="block text-xs font-extrabold text-gray-700 mb-1.5"
              >
                المرحلة الدراسية *
              </label>
              <select
                id="unit-grade-select"
                value={formData.gradeId}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, gradeId: e.target.value }))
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
          </div>

          <div className="flex-shrink-0 px-6 py-4 border-t border-gray-100 bg-white flex items-center gap-3">
            <button
              type="submit"
              className="flex-1 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-5 py-3 rounded-xl font-bold hover:shadow-lg transition-all inline-flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{isEditing ? "تحديث الوحدة" : "إضافة الوحدة"}</span>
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
