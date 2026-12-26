"use client";

import type {
  Grade,
  LiveSession,
  SessionFormState,
} from "@/hooks/useSessions";
import { Loader2, Video, X } from "lucide-react";
import React, { useEffect } from "react";

interface SessionFormProps {
  formData: SessionFormState;
  setFormData: React.Dispatch<React.SetStateAction<SessionFormState>>;
  grades: Grade[];
  editingSession: LiveSession | null;
  isSubmitting?: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export default function SessionForm({
  formData,
  setFormData,
  grades,
  editingSession,
  isSubmitting = false,
  onSubmit,
  onClose,
}: SessionFormProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose]);

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={() => !isSubmitting && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-form-title"
    >
      <div
        className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-gray-100 animate-fadeInUp"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-100 flex justify-between items-center bg-gray-50/70 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#1B9AAA] to-[#06D6A0] text-white flex items-center justify-center shadow-sm">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="session-form-title"
                className="text-lg font-extrabold text-[#1A1A1A]"
              >
                {editingSession ? "تعديل الحصة المباشرة" : "إضافة حصة جديدة"}
              </h2>
              <p className="text-xs text-gray-500">
                أدخل تفاصيل الحصة ورابط البث لتجهيز أكواد الطلاب
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-9 h-9 rounded-xl hover:bg-gray-200/70 flex items-center justify-center text-gray-500 transition-colors disabled:opacity-50"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          id="session-form"
          onSubmit={onSubmit}
          className="flex-1 min-h-0 overflow-y-auto modal-scroll p-6 space-y-5"
        >
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              العنوان *
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(event) =>
                setFormData((prev) => ({ ...prev, title: event.target.value }))
              }
              placeholder="مثال: مراجعة ليلة الامتحان — الوحدة الأولى"
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              رمز الحصة (Slug Prefix)
            </label>
            <input
              type="text"
              value={formData.slug}
              placeholder="مثال: MIDTERM أو REV1"
              onChange={(event) =>
                setFormData((prev) => ({
                  ...prev,
                  slug: event.target.value.toUpperCase(),
                }))
              }
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none text-left font-mono"
              dir="ltr"
            />
            <p className="text-xs text-gray-500 mt-1">
              يُكتب في بداية كود الدخول للطلاب لتمييز الحصة بسهولة.
            </p>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              الوصف
            </label>
            <textarea
              value={formData.description}
              onChange={(event) =>
                setFormData((prev) => ({
                  ...prev,
                  description: event.target.value,
                }))
              }
              rows={3}
              placeholder="ملاحظات أو محتوى الحصة المباشرة (اختياري)..."
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              رابط البث / الحصة *
            </label>
            <input
              type="url"
              value={formData.sessionLink}
              placeholder="https://zoom.us/j/... أو رابط البث"
              onChange={(event) =>
                setFormData((prev) => ({
                  ...prev,
                  sessionLink: event.target.value,
                }))
              }
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none text-left"
              dir="ltr"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              رابط مجموعة الواتساب (اختياري)
            </label>
            <input
              type="url"
              placeholder="https://chat.whatsapp.com/..."
              value={formData.whatsappLink}
              onChange={(event) =>
                setFormData((prev) => ({
                  ...prev,
                  whatsappLink: event.target.value,
                }))
              }
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none text-left"
              dir="ltr"
            />
            <p className="text-xs text-gray-500 mt-1">
              يظهر للطالب فوراً بعد إدخال الكود للانضمام لمجموعة المراجعة.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                تاريخ ووقت الحصة *
              </label>
              <input
                type="datetime-local"
                value={formData.sessionDateTime}
                onChange={(event) =>
                  setFormData((prev) => ({
                    ...prev,
                    sessionDateTime: event.target.value,
                  }))
                }
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                المدة بالدقائق *
              </label>
              <input
                type="number"
                min={1}
                max={600}
                value={formData.durationMinutes}
                onChange={(event) =>
                  setFormData((prev) => ({
                    ...prev,
                    durationMinutes: Number(event.target.value),
                  }))
                }
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                الصف الدراسي *
              </label>
              <select
                value={formData.gradeId}
                onChange={(event) =>
                  setFormData((prev) => ({
                    ...prev,
                    gradeId: event.target.value,
                  }))
                }
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none bg-white"
                required
              >
                <option value="">-- اختر الصف --</option>
                {grades.map((grade) => (
                  <option key={grade.id} value={grade.id}>
                    {grade.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </form>

        {/* Sticky Footer */}
        <div className="px-6 py-4 border-t border-gray-100 bg-gray-50/70 flex gap-3 flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 px-6 py-3 border-2 border-gray-200 bg-white text-gray-700 rounded-xl font-bold hover:bg-gray-50 transition-all disabled:opacity-50"
          >
            إلغاء
          </button>
          <button
            type="submit"
            form="session-form"
            disabled={isSubmitting}
            className="flex-1 px-6 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold hover:shadow-lg transition-all inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {isSubmitting
                ? "جاري الحفظ..."
                : editingSession
                  ? "تحديث الحصة"
                  : "إنشاء الحصة"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
