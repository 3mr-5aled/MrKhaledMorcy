import React from "react";
import { Grade } from "@/hooks/useStudents";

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
  editingStudent: any;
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-lg bg-white p-4 max-h-[80vh] overflow-y-auto shadow-2xl">
        <h2 className="mb-3 text-lg font-bold text-gray-900">
          {editingStudent ? "تعديل طالب" : "إضافة طالب"}
        </h2>
        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700">
              صورة الطالب
            </label>
            <div className="mt-1 flex items-center gap-3">
              {imagePreview && (
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="h-16 w-16 rounded-full object-cover"
                />
              )}
              <label className="cursor-pointer rounded bg-gray-200 px-4 py-2 hover:bg-gray-300">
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
            <label className="block text-sm font-medium text-gray-700">
              اسم الطالب
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">
              الصف الدراسي
            </label>
            <select
              value={formData.gradeId}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, gradeId: e.target.value }))
              }
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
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
          <div>
            <label className="block text-sm font-medium text-gray-700">
              درجة الطالب
            </label>
            <input
              type="number"
              value={formData.studentGrade || ""}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  studentGrade: e.target.value ? parseInt(e.target.value, 10) : 0,
                }))
              }
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
              required
              min="0"
              placeholder="أدخل درجة الطالب"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">
              درجة الاختبار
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
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
              required
              min="1"
              placeholder="أدخل درجة الاختبار"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              الترتيب
            </label>
            <div className="space-y-2">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="position"
                  value="FIRST"
                  checked={formData.position === "FIRST"}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      position: e.target.value as any,
                    }))
                  }
                  className="h-4 w-4"
                />
                <span className="text-sm">🥇 الأول</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="position"
                  value="SECOND"
                  checked={formData.position === "SECOND"}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      position: e.target.value as any,
                    }))
                  }
                  className="h-4 w-4"
                />
                <span className="text-sm">🥈 الثاني</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="position"
                  value="THIRD"
                  checked={formData.position === "THIRD"}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      position: e.target.value as any,
                    }))
                  }
                  className="h-4 w-4"
                />
                <span className="text-sm">🥉 الثالث</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="position"
                  value="NONE"
                  checked={formData.position === "NONE"}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      position: e.target.value as any,
                    }))
                  }
                  className="h-4 w-4"
                />
                <span className="text-sm">بدون ترتيب</span>
              </label>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={formData.isVisible}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, isVisible: e.target.checked }))
              }
              className="h-4 w-4 rounded border-gray-300"
            />
            <label className="text-sm font-medium text-gray-700">
              إظهار في لوحة الشرف
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded bg-gray-500 px-4 py-2 text-white hover:bg-gray-600"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="rounded bg-blue-500 px-4 py-2 text-white hover:bg-blue-600"
              disabled={uploadingImage}
            >
              {editingStudent ? "تحديث" : "إضافة"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
