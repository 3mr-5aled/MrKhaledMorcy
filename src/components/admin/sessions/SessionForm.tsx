import React from "react";
import { X } from "lucide-react";
import { Grade, LiveSession } from "@/hooks/useSessions";

interface SessionFormProps {
  formData: {
    title: string;
    slug: string;
    description: string;
    sessionLink: string;
    whatsappLink: string;
    sessionDateTime: string;
    durationMinutes: number;
    gradeId: string;
  };
  setFormData: React.Dispatch<React.SetStateAction<{
    title: string;
    slug: string;
    description: string;
    sessionLink: string;
    whatsappLink: string;
    sessionDateTime: string;
    durationMinutes: number;
    gradeId: string;
  }>>;
  grades: Grade[];
  editingSession: LiveSession | null;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export default function SessionForm({
  formData,
  setFormData,
  grades,
  editingSession,
  onSubmit,
  onClose,
}: SessionFormProps) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="p-6 border-b border-gray-150 flex justify-between items-center bg-gray-55/10">
          <h2 className="text-xl font-bold text-gray-900">
            {editingSession ? "تعديل الحصة" : "إضافة حصة جديدة"}
          </h2>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="p-6 space-y-5">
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
              placeholder="مثال: MIDTERM or REV1"
              onChange={(event) =>
                setFormData((prev) => ({ ...prev, slug: event.target.value.toUpperCase() }))
              }
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none text-left"
              dir="ltr"
            />
            <p className="text-xs text-gray-500 mt-1">
              الرمز ده هيتكتب في بداية الكود للطلاب بدلاً من رمز الصف.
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
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              رابط البث/الحصة *
            </label>
            <input
              type="url"
              value={formData.sessionLink}
              onChange={(event) =>
                setFormData((prev) => ({
                  ...prev,
                  sessionLink: event.target.value,
                }))
              }
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              رابط مجموعة الواتساب (WhatsApp Group Link)
            </label>
            <input
              type="url"
              placeholder="مثال: https://chat.whatsapp.com/..."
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
              الرابط ده هيظهر للطلاب فوراً بعد إدخال الكود (للاشتراك في مجموعة المراجعة).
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
                المدة بالدقائق
              </label>
              <input
                type="number"
                min={1}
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
                الصف *
              </label>
              <select
                value={formData.gradeId}
                onChange={(event) =>
                  setFormData((prev) => ({ ...prev, gradeId: event.target.value }))
                }
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                required
              >
                <option value="">-- اختر --</option>
                {grades.map((grade) => (
                  <option key={grade.id} value={grade.id}>
                    {grade.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-4 pt-4 border-t border-gray-200">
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
              {editingSession ? "تحديث الحصة" : "إنشاء الحصة"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
