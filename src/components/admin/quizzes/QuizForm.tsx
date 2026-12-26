import React from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { AdminQuizItem, QuizFormData } from "@/hooks/useQuizzes";
import type { Grade, Lesson, Unit } from "@/types/entities";
import { Trash2, X } from "lucide-react";

interface QuizFormProps {
  formData: QuizFormData;
  setFormData: React.Dispatch<React.SetStateAction<QuizFormData>>;
  grades: Grade[];
  units: Unit[];
  lessons: Lesson[];
  selectedGrade: string;
  selectedUnit: string;
  handleGradeChange: (gradeId: string) => void;
  handleUnitChange: (unitId: string) => void;
  editingQuiz: AdminQuizItem | null;
  onSubmit: (e: React.FormEvent) => void;
  onDeleteRequest?: () => void;
  onClose: () => void;
}

export default function QuizForm({
  formData,
  setFormData,
  grades,
  units,
  lessons,
  selectedGrade,
  selectedUnit,
  handleGradeChange,
  handleUnitChange,
  editingQuiz,
  onSubmit,
  onDeleteRequest,
  onClose,
}: QuizFormProps) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="p-6 border-b border-gray-150 flex justify-between items-center bg-gray-55/10">
          <h2 className="text-xl font-bold text-gray-900">
            {editingQuiz ? "تعديل الاختبار" : "إضافة اختبار جديد"}
          </h2>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="p-6 space-y-6">
          {/* Title */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              العنوان *
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, title: e.target.value }))
              }
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
              required
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              الوصف
            </label>
            <textarea
              value={formData.description}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, description: e.target.value }))
              }
              rows={3}
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
            />
          </div>

          {/* Google Form URL */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              رابط Google Form *
            </label>
            <input
              type="url"
              value={formData.googleFormUrl}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, googleFormUrl: e.target.value }))
              }
              placeholder="https://docs.google.com/forms/d/..."
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
              required
            />
          </div>

          {/* Category Type */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              نوع الفئة *
            </label>
            <select
              value={formData.categoryType}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  categoryType: e.target.value as QuizFormData["categoryType"],
                }))
              }
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
            >
              <option value="LESSON">درس</option>
              <option value="UNIT_EXERCISE">تمارين على الوحدة</option>
              <option value="EXAM">امتحان</option>
              <option value="OTHER">أخرى</option>
            </select>
          </div>

          {/* Custom Title (shown only for OTHER) */}
          {formData.categoryType === "OTHER" && (
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                العنوان المخصص *
              </label>
              <input
                type="text"
                value={formData.customTitle}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, customTitle: e.target.value }))
                }
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                required
              />
            </div>
          )}

          {/* Grade, Unit, Lesson Selection */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                المرحلة الدراسية
              </label>
              <select
                value={selectedGrade}
                onChange={(e) => handleGradeChange(e.target.value)}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
              >
                <option value="">-- اختياري --</option>
                {grades.map((grade) => (
                  <option key={grade.id} value={grade.id}>
                    {grade.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                الوحدة
              </label>
              <select
                value={selectedUnit}
                onChange={(e) => handleUnitChange(e.target.value)}
                disabled={!selectedGrade}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none disabled:bg-gray-100"
              >
                <option value="">-- اختياري --</option>
                {units.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                الدرس
              </label>
              <select
                value={formData.lessonId}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, lessonId: e.target.value }))
                }
                disabled={!selectedUnit}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none disabled:bg-gray-100"
              >
                <option value="">-- اختياري --</option>
                {lessons.map((lesson) => (
                  <option key={lesson.id} value={lesson.id}>
                    {lesson.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Duration and Order */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                المدة (بالدقائق)
              </label>
              <input
                type="number"
                value={formData.duration || ""}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    duration: e.target.value ? parseInt(e.target.value) : null,
                  }))
                }
                min="0"
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                الترتيب
              </label>
              <input
                type="number"
                value={formData.order}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    order: parseInt(e.target.value) || 0,
                  }))
                }
                min="0"
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
              />
            </div>
          </div>

          {/* Publishing */}
          <div className="bg-[#FFC43D]/5 border border-[#FFC43D]/20 rounded-2xl p-4 space-y-4">
            <h3 className="font-bold text-gray-900">إعدادات النشر</h3>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                حالة النشر
              </label>
              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    status: e.target.value as QuizFormData["status"],
                  }))
                }
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
              >
                <option value="DRAFT">مسودة</option>
                <option value="SCHEDULED">مجدول</option>
                <option value="PUBLISHED">منشور</option>
              </select>
            </div>

            {formData.status === "SCHEDULED" && (
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  تاريخ النشر (توقيت مصر)
                </label>
                <DatePicker
                  selected={formData.publishAt}
                  onChange={(date: Date | null) =>
                    setFormData((prev) => ({ ...prev, publishAt: date }))
                  }
                  showTimeSelect
                  timeFormat="HH:mm"
                  timeIntervals={15}
                  dateFormat="yyyy-MM-dd h:mm aa"
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                  placeholderText="اختر تاريخ ووقت النشر"
                  minDate={new Date()}
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isVisible"
                checked={formData.isVisible}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, isVisible: e.target.checked }))
                }
                className="w-5 h-5 text-[#1B9AAA] border-gray-300 rounded focus:ring-[#1B9AAA]"
              />
              <label htmlFor="isVisible" className="text-sm text-gray-700">
                مرئي للطلاب
              </label>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200">
            {editingQuiz && onDeleteRequest && (
              <button
                type="button"
                onClick={onDeleteRequest}
                className="px-4 py-3 rounded-xl bg-[#EF476F]/12 text-[#EF476F] hover:bg-[#EF476F] hover:text-white font-bold transition-all inline-flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                <span>حذف الاختبار</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-6 py-3 border-2 border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-50 transition-all"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="flex-1 px-6 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold hover:shadow-lg transition-all"
            >
              {editingQuiz ? "تحديث الاختبار" : "إنشاء الاختبار"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
