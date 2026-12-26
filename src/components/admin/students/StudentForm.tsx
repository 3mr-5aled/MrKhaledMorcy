import React from "react";
import { Grade, Student } from "@/hooks/useStudents";
import { X } from "lucide-react";

interface StudentFormProps {
  formData: {
    name: string;
    gradeId: string;
    studentGrade: number;
    testGrade: number;
    position: "FIRST" | "SECOND" | "THIRD" | "NONE";
    image: string;
    isVisible: boolean;
  };
  setFormData: React.Dispatch<React.SetStateAction<{
    name: string;
    gradeId: string;
    studentGrade: number;
    testGrade: number;
    position: "FIRST" | "SECOND" | "THIRD" | "NONE";
    image: string;
    isVisible: boolean;
  }>>;
  gradesByStage: Record<string, Grade[]>;
  editingStudent: Student | null;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  imagePreview: string;
  uploadingImage: boolean;
  handleFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export default function StudentForm({
  formData,
  setFormData,
  gradesByStage,
  editingStudent,
  onSubmit,
  onClose,
  imagePreview,
  uploadingImage,
  handleFileSelect,
}: StudentFormProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 max-h-[85vh] overflow-y-auto shadow-2xl">
        <div className="flex justify-between items-center mb-5 pb-3 border-b border-gray-100">
          <h2 className="text-xl font-bold text-gray-900">
            {editingStudent ? "تعديل بيانات الطالب" : "إضافة طالب جديد"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              صورة الطالب
            </label>
            <div className="mt-1 flex items-center gap-4">
              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="h-16 w-16 rounded-full object-cover border border-gray-200 shadow-sm"
                />
              ) : (
                <div className="h-16 w-16 rounded-full bg-gray-100 border border-dashed border-gray-300 flex items-center justify-center text-gray-400 text-xs font-semibold">
                  لا توجد صورة
                </div>
              )}
              <label className="cursor-pointer rounded-xl bg-gray-100 border border-gray-200 px-4 py-2 text-sm font-bold text-gray-700 hover:bg-gray-200 transition-colors">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                {uploadingImage ? "جاري الرفع..." : "اختر صورة"}
              </label>
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              اسم الطالب *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
              className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              الصف الدراسي *
            </label>
            <select
              value={formData.gradeId}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, gradeId: e.target.value }))
              }
              className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
              required
            >
              <option value="">اختر الصف</option>
              {Object.entries(gradesByStage).map(([stage, stageGrades]) => (
                <optgroup key={stage} label={stage}>
                  {stageGrades.map((grade) => (
                    <option key={grade.id} value={grade.id}>
                      {grade.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                درجة الطالب *
              </label>
              <input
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
                    studentGrade: e.target.value ? parseInt(e.target.value, 10) : 0,
                  }))
                }
                className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
                required
                min="0"
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                درجة الاختبار *
              </label>
              <input
                type="number"
                value={formData.testGrade || ""}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    testGrade: e.target.value ? parseInt(e.target.value, 10) : 0,
                  }))
                }
                className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
                required
                min="1"
                placeholder="10"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              الترتيب
            </label>
            <div className="grid grid-cols-2 gap-2 bg-gray-50 p-3 rounded-2xl border border-gray-100">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="position"
                  value="FIRST"
                  checked={formData.position === "FIRST"}
                  onChange={() =>
                    setFormData((prev) => ({
                      ...prev,
                      position: "FIRST",
                    }))
                  }
                  className="h-4 w-4 text-[#1B9AAA] focus:ring-[#1B9AAA]"
                />
                <span className="text-sm font-semibold">🥇 الأول</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="position"
                  value="SECOND"
                  checked={formData.position === "SECOND"}
                  onChange={() =>
                    setFormData((prev) => ({
                      ...prev,
                      position: "SECOND",
                    }))
                  }
                  className="h-4 w-4 text-[#1B9AAA] focus:ring-[#1B9AAA]"
                />
                <span className="text-sm font-semibold">🥈 الثاني</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="position"
                  value="THIRD"
                  checked={formData.position === "THIRD"}
                  onChange={() =>
                    setFormData((prev) => ({
                      ...prev,
                      position: "THIRD",
                    }))
                  }
                  className="h-4 w-4 text-[#1B9AAA] focus:ring-[#1B9AAA]"
                />
                <span className="text-sm font-semibold">🥉 الثالث</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="position"
                  value="NONE"
                  checked={formData.position === "NONE"}
                  onChange={() =>
                    setFormData((prev) => ({
                      ...prev,
                      position: "NONE",
                    }))
                  }
                  className="h-4 w-4 text-[#1B9AAA] focus:ring-[#1B9AAA]"
                />
                <span className="text-sm font-semibold text-gray-500">بدون ترتيب</span>
              </label>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-gray-50 p-3 rounded-2xl border border-gray-100">
            <input
              type="checkbox"
              id="isVisible"
              checked={formData.isVisible}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, isVisible: e.target.checked }))
              }
              className="h-5 w-5 rounded border-gray-300 text-[#1B9AAA] focus:ring-[#1B9AAA] cursor-pointer"
            />
            <label htmlFor="isVisible" className="text-sm font-bold text-gray-700 cursor-pointer select-none">
              إظهار في لوحة الشرف
            </label>
          </div>

          <div className="flex gap-3 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border-2 border-gray-200 px-4 py-3 font-bold text-gray-700 hover:bg-gray-50 transition-all"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] px-4 py-3 font-bold text-white hover:shadow-lg transition-all"
              disabled={uploadingImage}
            >
              {editingStudent ? "تحديث" : "إضافة الطالب"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
