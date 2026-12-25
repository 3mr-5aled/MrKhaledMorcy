"use client";

import QuestionEditor from "@/components/admin/quizzes/QuestionEditor";
import RichTextEditor from "@/components/admin/quizzes/RichTextEditor";
import { createEmptyQuestion } from "@/hooks/useQuizBuilder";
import type { QuizQuestionDTO, QuizSectionDTO } from "@/types/quiz";
import {
  AlertTriangle,
  BookOpen,
  ImagePlus,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";

interface SectionEditorProps {
  section: QuizSectionDTO;
  index: number;
  totalSections: number;
  hasAttempts: boolean;
  onChange: (updated: QuizSectionDTO) => void;
  onDelete: () => void;
  onUploadImage: (file: File) => Promise<string | null>;
}

export default function SectionEditor({
  section,
  index,
  totalSections,
  hasAttempts,
  onChange,
  onDelete,
  onUploadImage,
}: SectionEditorProps) {
  const [showPassage, setShowPassage] = useState(
    Boolean(section.passageText || section.passageImage || section.needsImage),
  );
  const [uploading, setUploading] = useState(false);

  const handlePassageImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const url = await onUploadImage(file);
    if (url) {
      onChange({ ...section, passageImage: url, needsImage: false });
    }
    setUploading(false);
  };

  const updateQuestion = (qIndex: number, updated: QuizQuestionDTO) => {
    const next = [...section.questions];
    next[qIndex] = updated;
    onChange({ ...section, questions: next });
  };

  const deleteQuestion = (qIndex: number) => {
    onChange({
      ...section,
      questions: section.questions.filter((_, i) => i !== qIndex),
    });
  };

  const moveQuestion = (qIndex: number, dir: -1 | 1) => {
    const target = qIndex + dir;
    if (target < 0 || target >= section.questions.length) return;
    const next = [...section.questions];
    [next[qIndex], next[target]] = [next[target], next[qIndex]];
    onChange({ ...section, questions: next });
  };

  const addQuestion = () => {
    onChange({
      ...section,
      questions: [
        ...section.questions,
        createEmptyQuestion(section.questions.length),
      ],
    });
  };

  return (
    <div className="bg-gray-50/70 rounded-3xl border border-gray-200 p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <span className="px-3 py-1 rounded-xl bg-gray-900 text-white text-xs font-bold">
            القسم {index + 1}
          </span>
          <input
            type="text"
            dir="auto"
            value={section.title || ""}
            onChange={(e) => onChange({ ...section, title: e.target.value })}
            placeholder="عنوان القسم (اختياري، مثل: Choose the correct answer)..."
            className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-[#1B9AAA] outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPassage((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
              showPassage
                ? "bg-[#1B9AAA]/10 border-[#1B9AAA] text-[#1B9AAA]"
                : "bg-white border-gray-200 text-gray-600 hover:border-[#1B9AAA]"
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>{showPassage ? "إخفاء القطعة" : "إضافة قطعة فهم / صورة"}</span>
          </button>

          {totalSections > 1 && (
            <button
              type="button"
              onClick={() => {
                if (
                  hasAttempts &&
                  section.questions.some((q) => q.id) &&
                  !confirm(
                    "هذا القسم يحتوي على أسئلة عليها إجابات طلاب بالفعل. هل أنت متأكد من حذفه؟",
                  )
                ) {
                  return;
                }
                onDelete();
              }}
              className="p-2 text-[#EF476F] hover:bg-red-50 rounded-xl"
              title="حذف القسم"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {section.needsImage && !section.passageImage && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>
              <strong>هذا القسم يحتاج صورة:</strong>{" "}
              {section.imageHint || "ارفع صورة القطعة أو الرسم التوضيحي"}
            </span>
          </div>
          <label className="px-3 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-bold cursor-pointer">
            {uploading ? "جاري الرفع..." : "رفع الصورة"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploading}
              onChange={handlePassageImage}
            />
          </label>
        </div>
      )}

      {showPassage && (
        <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
          <RichTextEditor
            value={section.passageText || ""}
            onChange={(val) => onChange({ ...section, passageText: val })}
            placeholder="نص قطعة الفهم (Reading Passage) أو المحادثة (Dialogue) — يمكنك تسطير أو تمييز الكلمات..."
            minHeightClass="min-h-[120px]"
            ariaLabel={`قطعة الفهم للقسم ${index + 1}`}
          />

          {section.passageImage ? (
            <div className="relative inline-block">
              <img
                src={section.passageImage}
                alt="صورة القسم"
                className="max-h-48 rounded-xl border border-gray-200 object-contain"
              />
              <button
                type="button"
                onClick={() => onChange({ ...section, passageImage: null })}
                className="absolute -top-2 -left-2 w-6 h-6 bg-[#EF476F] text-white rounded-full flex items-center justify-center shadow"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-dashed border-gray-300 rounded-xl text-xs font-semibold text-gray-600 hover:border-[#1B9AAA] hover:text-[#1B9AAA] cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              <span>{uploading ? "جاري الرفع..." : "إرفاق صورة للقطعة"}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploading}
                onChange={handlePassageImage}
              />
            </label>
          )}
        </div>
      )}

      <div className="space-y-3">
        {section.questions.map((q, qIdx) => (
          <QuestionEditor
            key={q.id || `q-${index}-${qIdx}`}
            question={q}
            index={qIdx}
            totalQuestions={section.questions.length}
            hasAttempts={hasAttempts}
            onChange={(updated) => updateQuestion(qIdx, updated)}
            onDelete={() => deleteQuestion(qIdx)}
            onMove={(dir) => moveQuestion(qIdx, dir)}
            onUploadImage={onUploadImage}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={addQuestion}
        className="w-full py-3 border-2 border-dashed border-gray-300 rounded-2xl text-sm font-bold text-gray-600 hover:border-[#1B9AAA] hover:text-[#1B9AAA] hover:bg-white transition-all flex items-center justify-center gap-2"
      >
        <Plus className="w-4 h-4" />
        <span>إضافة سؤال جديد في هذا القسم</span>
      </button>
    </div>
  );
}
