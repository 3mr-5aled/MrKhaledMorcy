"use client";

import type { Grade, Student, StudentFormData } from "@/hooks/useStudents";
import { groupGradesByStage } from "@/lib/stageGrouping";
import type { Grade as EntityGrade } from "@/types/entities";
import {
  Award,
  Camera,
  Crown,
  Eye,
  EyeOff,
  Loader2,
  Medal,
  Minus,
  Save,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import Image from "next/image";
import React, { useEffect, useMemo } from "react";

interface StudentFormProps {
  formData: StudentFormData;
  setFormData: React.Dispatch<React.SetStateAction<StudentFormData>>;
  grades: Grade[];
  editingStudent: Student | null;
  isSaving: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  imagePreview: string;
  uploadingImage: boolean;
  handleFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearImage: () => void;
}

const POSITION_OPTIONS: ReadonlyArray<{
  key: StudentFormData["position"];
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
}> = [
  {
    key: "FIRST",
    label: "الأول",
    icon: Crown,
    activeClass: "border-[#FFC43D] bg-[#FFC43D]/20 text-amber-950",
  },
  {
    key: "SECOND",
    label: "الثاني",
    icon: Medal,
    activeClass: "border-[#1B9AAA] bg-[#1B9AAA]/12 text-[#1B9AAA]",
  },
  {
    key: "THIRD",
    label: "الثالث",
    icon: Award,
    activeClass: "border-[#EF476F] bg-[#EF476F]/12 text-[#EF476F]",
  },
  {
    key: "NONE",
    label: "بدون مركز",
    icon: Minus,
    activeClass: "border-gray-400 bg-gray-100 text-gray-800",
  },
];

export default function StudentForm({
  formData,
  setFormData,
  grades,
  editingStudent,
  isSaving,
  onSubmit,
  onClose,
  imagePreview,
  uploadingImage,
  handleFileSelect,
  onClearImage,
}: StudentFormProps) {
  const stageGroups = useMemo(() => {
    const normalized: EntityGrade[] = grades.map((g) => ({
      id: g.id,
      name: g.name,
      slug: g.slug,
      stage: g.stage,
      color: g.color || "#1B9AAA",
      order: g.order,
    }));
    return groupGradesByStage(normalized);
  }, [grades]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const percent =
    formData.testGrade > 0
      ? Math.round((formData.studentGrade / formData.testGrade) * 100)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={editingStudent ? "تعديل بيانات الطالب" : "إضافة طالب جديد"}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col rounded-3xl bg-white shadow-2xl border border-gray-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Brand Gradient Header */}
        <div className="flex-shrink-0 flex items-center justify-between gap-3 px-6 py-4 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold">
                {editingStudent ? "تعديل بيانات الطالب" : "إضافة طالب للمتصدرين"}
              </h2>
              <p className="text-xs text-white/85">
                أدخل الاسم والصف والدرجة والمركز والصورة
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
            {/* Student Photo */}
            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80 flex flex-wrap items-center gap-4">
              {imagePreview ? (
                <div className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-white shadow-sm ring-2 ring-[#1B9AAA]/30 flex-shrink-0 bg-gray-100">
                  <Image
                    src={imagePreview}
                    alt="صورة الطالب"
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="w-16 h-16 rounded-full bg-white border-2 border-dashed border-gray-300 flex items-center justify-center text-gray-400 flex-shrink-0">
                  <Camera className="w-6 h-6" />
                </div>
              )}

              <div className="flex-1 min-w-0 space-y-1.5">
                <p className="text-xs font-extrabold text-gray-700">
                  صورة الطالب (اختياري)
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-white border border-gray-200 px-3.5 py-2 text-xs font-extrabold text-[#1B9AAA] hover:bg-[#1B9AAA]/5 transition-colors">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileSelect}
                      className="hidden"
                      disabled={uploadingImage}
                    />
                    <Camera className="w-3.5 h-3.5" />
                    <span>
                      {uploadingImage
                        ? "جاري الرفع..."
                        : imagePreview
                          ? "تغيير الصورة"
                          : "اختيار صورة"}
                    </span>
                  </label>

                  {imagePreview && (
                    <button
                      type="button"
                      onClick={onClearImage}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#EF476F]/10 text-[#EF476F] hover:bg-[#EF476F] hover:text-white px-3 py-2 text-xs font-extrabold transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>إزالة</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Name */}
            <div>
              <label
                htmlFor="student-name-input"
                className="block text-xs font-extrabold text-gray-700 mb-1.5"
              >
                اسم الطالب *
              </label>
              <input
                id="student-name-input"
                type="text"
                value={formData.name}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="مثال: أحمد محمد علي"
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-semibold text-[#1A1A1A] focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] outline-none transition-all"
                required
              />
            </div>

            {/* Grade */}
            <div>
              <label
                htmlFor="student-grade-select"
                className="block text-xs font-extrabold text-gray-700 mb-1.5"
              >
                الصف الدراسي *
              </label>
              <select
                id="student-grade-select"
                value={formData.gradeId}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, gradeId: e.target.value }))
                }
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-semibold text-[#1A1A1A] focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] outline-none transition-all"
                required
              >
                <option value="">اختر الصف</option>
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

            {/* Scores */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-gray-700">
                  الدرجة *
                </span>
                {percent !== null && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#06D6A0]/15 text-emerald-800 text-[11px] font-extrabold">
                    النسبة: {percent}%
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200/80">
                  <label
                    htmlFor="student-score-input"
                    className="block text-[11px] font-extrabold text-gray-500 mb-1"
                  >
                    درجة الطالب
                  </label>
                  <input
                    id="student-score-input"
                    type="number"
                    value={
                      formData.studentGrade === undefined ||
                      Number.isNaN(formData.studentGrade)
                        ? ""
                        : formData.studentGrade
                    }
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        studentGrade: e.target.value
                          ? parseInt(e.target.value, 10)
                          : 0,
                      }))
                    }
                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-extrabold text-[#1A1A1A] focus:ring-2 focus:ring-[#1B9AAA] outline-none"
                    required
                    min={0}
                    placeholder="0"
                  />
                </div>
                <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200/80">
                  <label
                    htmlFor="test-score-input"
                    className="block text-[11px] font-extrabold text-gray-500 mb-1"
                  >
                    الدرجة النهائية
                  </label>
                  <input
                    id="test-score-input"
                    type="number"
                    value={formData.testGrade || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        testGrade: e.target.value
                          ? parseInt(e.target.value, 10)
                          : 0,
                      }))
                    }
                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-extrabold text-[#1A1A1A] focus:ring-2 focus:ring-[#1B9AAA] outline-none"
                    required
                    min={1}
                    placeholder="60"
                  />
                </div>
              </div>
            </div>

            {/* Position Cards */}
            <div className="space-y-2">
              <span className="block text-xs font-extrabold text-gray-700">
                المركز
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {POSITION_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = formData.position === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, position: opt.key }))
                      }
                      className={`py-2.5 px-2 rounded-2xl border-2 text-xs font-extrabold flex flex-col items-center gap-1 transition-all ${
                        active
                          ? `${opt.activeClass} shadow-2xs`
                          : "border-gray-100 bg-gray-50 text-gray-600 hover:bg-white hover:border-gray-200"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visibility Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={formData.isVisible}
              onClick={() =>
                setFormData((prev) => ({ ...prev, isVisible: !prev.isVisible }))
              }
              className="w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-gray-50 border border-gray-200 hover:bg-gray-100/70 transition-colors text-right"
            >
              <div className="flex items-center gap-2.5">
                {formData.isVisible ? (
                  <Eye className="w-4 h-4 text-[#06D6A0]" />
                ) : (
                  <EyeOff className="w-4 h-4 text-gray-400" />
                )}
                <div>
                  <div className="text-xs font-extrabold text-[#1A1A1A]">
                    {formData.isVisible
                      ? "ظاهر في قائمة المتصدرين"
                      : "مخفي مؤقتاً"}
                  </div>
                  <div className="text-[11px] text-gray-500">
                    تحكم سريع في ظهور الطالب بالصفحة الرئيسية للموقع
                  </div>
                </div>
              </div>
              <span
                className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center flex-shrink-0 ${
                  formData.isVisible
                    ? "bg-[#06D6A0] justify-start"
                    : "bg-gray-300 justify-end"
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
              </span>
            </button>
          </div>

          {/* Pinned Footer */}
          <div className="flex-shrink-0 px-6 py-4 border-t border-gray-100 bg-white flex items-center gap-3">
            <button
              type="submit"
              disabled={uploadingImage || isSaving}
              className="flex-1 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-5 py-3 rounded-xl font-bold hover:shadow-lg transition-all inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{editingStudent ? "تحديث البيانات" : "إضافة الطالب"}</span>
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
