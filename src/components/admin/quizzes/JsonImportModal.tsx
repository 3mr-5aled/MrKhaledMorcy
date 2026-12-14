"use client";

import {
  GEMINI_QUIZ_SKILL_PROMPT,
  parseQuizJsonImport,
  type ParsedQuizImport,
} from "@/lib/quizJsonImport";
import showToast from "@/lib/toast";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  FileJson,
  Image as ImageIcon,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { useState } from "react";

interface JsonImportModalProps {
  onImport: (data: ParsedQuizImport) => void;
  onClose: () => void;
}

export default function JsonImportModal({
  onImport,
  onClose,
}: JsonImportModalProps) {
  const [rawJson, setRawJson] = useState("");
  const [preview, setPreview] = useState<ParsedQuizImport | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  const handleValidate = (input: string) => {
    setRawJson(input);
    if (!input.trim()) {
      setPreview(null);
      setErrors([]);
      return;
    }

    const result = parseQuizJsonImport(input);
    if (result.success) {
      setPreview(result.data);
      setErrors([]);
    } else {
      setPreview(null);
      setErrors(result.errors);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    handleValidate(text);
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(GEMINI_QUIZ_SKILL_PROMPT);
      showToast.success("تم نسخ برومبت Gemini — ألصقه في إعدادات الـ Gem");
    } catch {
      showToast.error("تعذر النسخ التلقائي");
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#1B9AAA]/10 flex items-center justify-center text-[#1B9AAA]">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">
                استيراد اختبار من JSON (Gemini)
              </h2>
              <p className="text-sm text-gray-500">
                ألصق كود JSON الناتج من Gemini أو ارفع ملف .json للمعاينة والتعديل
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-50 p-3 rounded-2xl border border-gray-200">
            <label className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 hover:border-[#1B9AAA] cursor-pointer">
              <Upload className="w-4 h-4 text-[#1B9AAA]" />
              <span>رفع ملف JSON</span>
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleFileUpload}
              />
            </label>

            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#1B9AAA]/10 text-[#1B9AAA] rounded-xl text-sm font-bold hover:bg-[#1B9AAA]/20 transition-colors"
            >
              <Copy className="w-4 h-4" />
              <span>نسخ برومبت Gemini للمستر</span>
            </button>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              كود JSON
            </label>
            <textarea
              dir="ltr"
              value={rawJson}
              onChange={(e) => handleValidate(e.target.value)}
              rows={10}
              placeholder='{ "version": 1, "title": "...", "sections": [...] }'
              className="w-full p-4 font-mono text-sm border border-gray-200 rounded-2xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none bg-gray-50"
            />
          </div>

          {errors.length > 0 && (
            <div className="p-4 rounded-2xl bg-[#EF476F]/10 border border-[#EF476F]/30 space-y-1">
              <div className="flex items-center gap-2 text-[#EF476F] font-bold text-sm">
                <AlertCircle className="w-4 h-4" />
                <span>يوجد أخطاء في صيغة JSON:</span>
              </div>
              <ul className="list-disc list-inside text-sm text-red-700 space-y-1">
                {errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {preview && (
            <div className="p-4 rounded-2xl bg-[#06D6A0]/10 border border-[#06D6A0]/30 space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 font-bold">
                <CheckCircle2 className="w-5 h-5 text-[#06D6A0]" />
                <span>الكود سليم وجاهز للاستيراد</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm pt-1">
                <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                  <div className="text-gray-500 text-xs">الأقسام</div>
                  <div className="font-bold text-gray-900">
                    {preview.stats.sectionCount}
                  </div>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                  <div className="text-gray-500 text-xs">الأسئلة</div>
                  <div className="font-bold text-gray-900">
                    {preview.stats.questionCount}
                  </div>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                  <div className="text-gray-500 text-xs">إجمالي الدرجات</div>
                  <div className="font-bold text-gray-900">
                    {preview.stats.totalPoints}
                  </div>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-amber-200">
                  <div className="text-amber-700 text-xs flex items-center gap-1">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>تحتاج صور</span>
                  </div>
                  <div className="font-bold text-amber-800">
                    {preview.stats.needsImageCount}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-100 flex items-center justify-end gap-3 bg-gray-50">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 border border-gray-200 rounded-xl font-semibold text-gray-700 hover:bg-white"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={!preview}
            onClick={() => preview && onImport(preview)}
            className="px-6 py-2.5 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 hover:shadow-lg transition-all"
          >
            <FileJson className="w-4 h-4" />
            <span>استيراد إلى المحرر</span>
          </button>
        </div>
      </div>
    </div>
  );
}
