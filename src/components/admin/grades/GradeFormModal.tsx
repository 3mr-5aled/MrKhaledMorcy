"use client";

import { CANONICAL_STAGES } from "@/lib/stageGrouping";
import {
  Check,
  GraduationCap,
  Hash,
  Palette,
  Save,
  X,
} from "lucide-react";
import { useEffect } from "react";

export type GradeFormData = {
  name: string;
  stage: string;
  color: string;
  order: number;
};

const PRESET_COLORS = [
  "#1B9AAA",
  "#06D6A0",
  "#EF476F",
  "#FFC43D",
  "#0F766E",
  "#2563EB",
  "#EA580C",
  "#475569",
] as const;

interface GradeFormModalProps {
  isEditing: boolean;
  formData: GradeFormData;
  setFormData: React.Dispatch<React.SetStateAction<GradeFormData>>;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function GradeFormModal({
  isEditing,
  formData,
  setFormData,
  onSubmit,
  onClose,
}: GradeFormModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const activeColor = formData.color || "#1B9AAA";
  const isCustomStage =
    Boolean(formData.stage) &&
    !(CANONICAL_STAGES as readonly string[]).includes(formData.stage);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "تعديل المرحلة الدراسية" : "إضافة مرحلة دراسية جديدة"}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col rounded-3xl bg-white shadow-2xl border border-gray-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Brand Header */}
        <div className="flex-shrink-0 flex items-center justify-between gap-3 px-6 py-4 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold">
                {isEditing ? "تعديل المرحلة الدراسية" : "إضافة مرحلة دراسية جديدة"}
              </h2>
              <p className="text-xs text-white/85">
                حدّد الاسم والمستوى الدراسي ولون التمييز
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
          <div className="flex-1 min-h-0 overflow-y-auto modal-scroll p-6 space-y-5">
          {/* Grade Name */}
          <div>
            <label
              htmlFor="grade-name-input"
              className="block text-xs font-extrabold text-gray-700 mb-1.5"
            >
              اسم المرحلة الدراسية *
            </label>
            <input
              id="grade-name-input"
              type="text"
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-semibold text-[#1A1A1A] focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
              placeholder="مثال: أولى إعدادي أو ثالثة ثانوي"
              required
            />
          </div>

          {/* Stage Selector Pills */}
          <div className="space-y-2">
            <span className="block text-xs font-extrabold text-gray-700">
              المستوى الدراسي *
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {CANONICAL_STAGES.map((stageOption) => {
                const active = formData.stage === stageOption;
                return (
                  <button
                    key={stageOption}
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({ ...prev, stage: stageOption }))
                    }
                    className={`px-3.5 py-3 rounded-2xl text-xs font-extrabold border-2 transition-all text-center ${
                      active
                        ? "bg-[#1B9AAA] text-white border-[#1B9AAA] shadow-sm"
                        : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-white hover:border-gray-300"
                    }`}
                  >
                    {stageOption}
                  </button>
                );
              })}
            </div>
            {isCustomStage && (
              <p className="text-xs text-gray-500">
                المستوى الحالي: <span className="font-bold">{formData.stage}</span>
              </p>
            )}
          </div>

          {/* Circular Color Picker + Preset Circles + Live Preview */}
          <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-extrabold text-gray-700">
                <Palette className="w-4 h-4 text-[#1B9AAA]" />
                <span>لون المرحلة</span>
              </span>
              <span
                dir="ltr"
                className="px-2.5 py-0.5 rounded-full bg-white border border-gray-200 font-mono text-[11px] font-bold text-gray-600 uppercase"
              >
                {activeColor}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {/* Primary Interactive Circular Color Picker */}
              <label
                className="relative group cursor-pointer flex items-center gap-3"
                title="اضغط لاختيار أي لون مخصص"
              >
                <span
                  className="w-14 h-14 rounded-full border-4 border-white shadow-md ring-2 ring-gray-200 group-hover:ring-[#1B9AAA] group-focus-within:ring-[#1B9AAA] group-hover:scale-105 transition-all flex items-center justify-center relative overflow-hidden"
                  style={{ backgroundColor: activeColor }}
                >
                  <Palette className="w-5 h-5 text-white drop-shadow pointer-events-none" />
                  <input
                    type="color"
                    value={activeColor}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, color: e.target.value }))
                    }
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    aria-label="اختيار لون المرحلة"
                  />
                </span>
                <span className="text-xs font-bold text-gray-600 group-hover:text-[#1B9AAA] transition-colors">
                  اضغط على الدائرة
                  <span className="block text-[11px] font-normal text-gray-400">
                    لاختيار أي لون
                  </span>
                </span>
              </label>

              <div className="h-9 w-px bg-gray-200 hidden sm:block" />

              {/* Quick Circular Swatches */}
              <div className="flex flex-wrap items-center gap-2">
                {PRESET_COLORS.map((hex) => {
                  const selected =
                    activeColor.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, color: hex }))
                      }
                      className={`w-8 h-8 rounded-full transition-all flex items-center justify-center border-2 ${
                        selected
                          ? "border-white ring-2 ring-[#1A1A1A] scale-110 shadow-sm"
                          : "border-white shadow-xs hover:scale-110"
                      }`}
                      style={{ backgroundColor: hex }}
                      title={hex}
                      aria-label={`اختيار اللون ${hex}`}
                    >
                      {selected && (
                        <Check className="w-4 h-4 text-white drop-shadow" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Badge Preview */}
            <div className="pt-3 border-t border-gray-200/70 flex items-center justify-between gap-3">
              <span className="text-[11px] font-bold text-gray-500">
                معاينة سريعة للبطاقة:
              </span>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-gray-200 shadow-2xs">
                <span
                  className="w-6 h-6 rounded-full text-white text-xs font-extrabold flex items-center justify-center"
                  style={{ backgroundColor: activeColor }}
                >
                  {formData.order}
                </span>
                <span className="text-xs font-extrabold text-[#1A1A1A]">
                  {formData.name.trim() || "اسم المرحلة"}
                </span>
              </div>
            </div>
          </div>

          {/* Order */}
          <div>
            <label
              htmlFor="grade-order-input"
              className="flex items-center gap-1.5 text-xs font-extrabold text-gray-700 mb-1.5"
            >
              <Hash className="w-4 h-4 text-gray-400" />
              <span>ترتيب الظهور</span>
            </label>
            <input
              id="grade-order-input"
              type="number"
              value={formData.order}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  order: parseInt(e.target.value, 10) || 0,
                }))
              }
              className="w-full sm:w-44 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold text-[#1A1A1A] focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] outline-none"
              min={0}
            />
          </div>

          </div>

          {/* Footer Actions */}
          <div className="flex-shrink-0 px-6 py-4 border-t border-gray-100 bg-white flex items-center gap-3">
            <button
              type="submit"
              className="flex-1 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all inline-flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{isEditing ? "تحديث المرحلة" : "حفظ المرحلة"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 bg-white border-2 border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-50 transition-all"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
