"use client";

import type { QuestionType, QuizOption, QuizQuestionDTO } from "@/types/quiz";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckSquare,
  CircleDot,
  ImagePlus,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";

interface QuestionEditorProps {
  question: QuizQuestionDTO;
  index: number;
  totalQuestions: number;
  hasAttempts: boolean;
  onChange: (updated: QuizQuestionDTO) => void;
  onDelete: () => void;
  onMove: (direction: -1 | 1) => void;
  onUploadImage: (file: File) => Promise<string | null>;
}

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  SINGLE_CHOICE: "اختيار من متعدد (إجابة واحدة)",
  MULTIPLE_CHOICE: "اختيار من متعدد (أكثر من إجابة)",
  SHORT_ANSWER: "إجابة قصيرة (Fill / Rewrite)",
  ESSAY: "سؤال مقالي (تصحيح يدوي)",
};

const LETTERS = "abcdefghijklmnopqrstuvwxyz";

export default function QuestionEditor({
  question,
  index,
  totalQuestions,
  hasAttempts,
  onChange,
  onDelete,
  onMove,
  onUploadImage,
}: QuestionEditorProps) {
  const [uploading, setUploading] = useState(false);
  const [newAcceptedAnswer, setNewAcceptedAnswer] = useState("");

  const handleTypeChange = (newType: QuestionType) => {
    let options = question.options;
    let correctAnswers = question.correctAnswers;

    if (newType === "SINGLE_CHOICE" || newType === "MULTIPLE_CHOICE") {
      if (options.length < 2) {
        options = [
          { id: "a", text: "" },
          { id: "b", text: "" },
          { id: "c", text: "" },
          { id: "d", text: "" },
        ];
      }
      if (newType === "SINGLE_CHOICE" && correctAnswers.length > 1) {
        correctAnswers = [correctAnswers[0]];
      }
    } else if (newType === "ESSAY") {
      options = [];
      correctAnswers = [];
    } else if (newType === "SHORT_ANSWER") {
      const prevOptions = question.options;
      options = [];
      correctAnswers = correctAnswers.filter(
        (c) => !prevOptions.some((o) => o.id === c),
      );
    }

    onChange({
      ...question,
      type: newType,
      options,
      correctAnswers,
    });
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const url = await onUploadImage(file);
    if (url) {
      onChange({ ...question, imageUrl: url, needsImage: false });
    }
    setUploading(false);
  };

  const toggleCorrectOption = (optId: string) => {
    if (question.type === "SINGLE_CHOICE") {
      onChange({ ...question, correctAnswers: [optId] });
      return;
    }

    const exists = question.correctAnswers.includes(optId);
    const next = exists
      ? question.correctAnswers.filter((id) => id !== optId)
      : [...question.correctAnswers, optId];
    onChange({ ...question, correctAnswers: next });
  };

  const addOption = () => {
    const usedIds = new Set(question.options.map((o) => o.id));
    let nextId = LETTERS[question.options.length] || `opt_${Date.now()}`;
    if (usedIds.has(nextId)) {
      nextId = `opt_${Date.now()}`;
    }
    onChange({
      ...question,
      options: [...question.options, { id: nextId, text: "" }],
    });
  };

  const updateOptionText = (optId: string, text: string) => {
    onChange({
      ...question,
      options: question.options.map((o: QuizOption) =>
        o.id === optId ? { ...o, text } : o,
      ),
    });
  };

  const removeOption = (optId: string) => {
    onChange({
      ...question,
      options: question.options.filter((o) => o.id !== optId),
      correctAnswers: question.correctAnswers.filter((id) => id !== optId),
    });
  };

  const addAcceptedAnswer = () => {
    const val = newAcceptedAnswer.trim();
    if (!val) return;
    if (!question.correctAnswers.includes(val)) {
      onChange({
        ...question,
        correctAnswers: [...question.correctAnswers, val],
      });
    }
    setNewAcceptedAnswer("");
  };

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 space-y-4 bg-white transition-all ${
        question.needsImage && !question.imageUrl
          ? "border-amber-400 ring-2 ring-amber-100"
          : "border-gray-200"
      }`}
    >
      {/* Question Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-[#1B9AAA]/10 text-[#1B9AAA] text-xs font-bold">
            سؤال {index + 1}
          </span>
          <select
            value={question.type}
            onChange={(e) => handleTypeChange(e.target.value as QuestionType)}
            className="px-3 py-1.5 text-sm border border-gray-200 rounded-xl bg-gray-50 font-semibold text-gray-800 focus:ring-2 focus:ring-[#1B9AAA] outline-none"
          >
            {Object.entries(QUESTION_TYPE_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-gray-50 px-2.5 py-1 rounded-xl border border-gray-200">
            <span className="text-xs text-gray-500">الدرجة:</span>
            <input
              type="number"
              min={0}
              step={0.5}
              value={question.points}
              onChange={(e) =>
                onChange({
                  ...question,
                  points: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="w-14 text-center text-sm font-bold bg-transparent outline-none"
            />
          </div>

          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            className="p-1.5 text-gray-500 hover:text-[#1B9AAA] disabled:opacity-30 rounded-lg hover:bg-gray-100"
            title="تحريك لأعلى"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={index === totalQuestions - 1}
            onClick={() => onMove(1)}
            className="p-1.5 text-gray-500 hover:text-[#1B9AAA] disabled:opacity-30 rounded-lg hover:bg-gray-100"
            title="تحريك لأسفل"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (
                hasAttempts &&
                question.id &&
                !confirm(
                  "هذا السؤال عليه إجابات طلاب بالفعل. هل أنت متأكد من حذفه؟",
                )
              ) {
                return;
              }
              onDelete();
            }}
            className="p-1.5 text-[#EF476F] hover:bg-red-50 rounded-lg"
            title="حذف السؤال"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Missing Image Warning */}
      {question.needsImage && !question.imageUrl && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 text-amber-600" />
            <span>
              <strong>هذا السؤال يحتاج صورة:</strong>{" "}
              {question.imageHint || "يرجى رفع صورة السؤال من الكتاب"}
            </span>
          </div>
          <label className="px-3 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-bold cursor-pointer hover:bg-amber-700">
            {uploading ? "جاري الرفع..." : "رفع الصورة الآن"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploading}
              onChange={handleImageFile}
            />
          </label>
        </div>
      )}

      {/* Prompt & Image */}
      <div className="space-y-2">
        <textarea
          dir="auto"
          rows={2}
          value={question.prompt}
          onChange={(e) => onChange({ ...question, prompt: e.target.value })}
          placeholder="اكتب نص السؤال هنا..."
          className="w-full p-3 border border-gray-200 rounded-xl text-base focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
        />

        <div className="flex flex-wrap items-center gap-3">
          {question.imageUrl ? (
            <div className="relative inline-block">
              <img
                src={question.imageUrl}
                alt="صورة السؤال"
                className="max-h-40 rounded-xl border border-gray-200 object-contain"
              />
              <button
                type="button"
                onClick={() => onChange({ ...question, imageUrl: null })}
                className="absolute -top-2 -left-2 w-6 h-6 bg-[#EF476F] text-white rounded-full flex items-center justify-center shadow"
                title="إزالة الصورة"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-dashed border-gray-300 rounded-xl text-xs font-semibold text-gray-600 hover:border-[#1B9AAA] hover:text-[#1B9AAA] cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              <span>{uploading ? "جاري الرفع..." : "إرفاق صورة للسؤال"}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploading}
                onChange={handleImageFile}
              />
            </label>
          )}
        </div>
      </div>

      {/* Options for Choice Questions */}
      {(question.type === "SINGLE_CHOICE" ||
        question.type === "MULTIPLE_CHOICE") && (
        <div className="space-y-2">
          <div className="text-xs font-bold text-gray-500">
            الاختيارات (اضغط على الدائرة/المربع لتحديد الإجابة الصحيحة):
          </div>
          {question.options.map((opt, optIdx) => {
            const isCorrect = question.correctAnswers.includes(opt.id);
            return (
              <div key={opt.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleCorrectOption(opt.id)}
                  className={`p-2 rounded-xl border transition-colors ${
                    isCorrect
                      ? "bg-[#06D6A0]/15 border-[#06D6A0] text-emerald-700"
                      : "bg-gray-50 border-gray-200 text-gray-400 hover:text-gray-600"
                  }`}
                  title={isCorrect ? "إجابة صحيحة" : "تحديد كإجابة صحيحة"}
                >
                  {question.type === "SINGLE_CHOICE" ? (
                    <CircleDot className="w-5 h-5" />
                  ) : (
                    <CheckSquare className="w-5 h-5" />
                  )}
                </button>
                <input
                  type="text"
                  dir="auto"
                  value={opt.text}
                  onChange={(e) => updateOptionText(opt.id, e.target.value)}
                  placeholder={`الاختيار ${optIdx + 1}`}
                  className={`flex-1 px-3 py-2 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#1B9AAA] ${
                    isCorrect
                      ? "border-[#06D6A0] bg-[#06D6A0]/5 font-semibold"
                      : "border-gray-200"
                  }`}
                />
                {question.options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeOption(opt.id)}
                    className="p-2 text-gray-400 hover:text-[#EF476F]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={addOption}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B9AAA] hover:underline pt-1"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة اختيار</span>
          </button>
        </div>
      )}

      {/* Accepted Answers for SHORT_ANSWER */}
      {question.type === "SHORT_ANSWER" && (
        <div className="space-y-2 bg-gray-50 p-3 rounded-xl border border-gray-200">
          <div className="text-xs font-bold text-gray-700">
            الإجابات النموذجية المقبولة (تُصحح تلقائياً بدون حساسية لحالة الأحرف — أو اتركها فارغة للتصحيح اليدوي):
          </div>
          <div className="flex flex-wrap gap-2">
            {question.correctAnswers.map((ans) => (
              <span
                key={ans}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#06D6A0]/15 text-emerald-800 rounded-full text-xs font-bold"
              >
                <span dir="auto">{ans}</span>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...question,
                      correctAnswers: question.correctAnswers.filter(
                        (a) => a !== ans,
                      ),
                    })
                  }
                  className="hover:text-red-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              dir="auto"
              value={newAcceptedAnswer}
              onChange={(e) => setNewAcceptedAnswer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addAcceptedAnswer();
                }
              }}
              placeholder="اكتب إجابة مقبولة واضغط Enter..."
              className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#1B9AAA]"
            />
            <button
              type="button"
              onClick={addAcceptedAnswer}
              className="px-4 py-2 bg-[#1B9AAA] text-white rounded-xl text-xs font-bold"
            >
              إضافة
            </button>
          </div>
        </div>
      )}

      {/* Explanation */}
      <div>
        <input
          type="text"
          dir="auto"
          value={question.explanation || ""}
          onChange={(e) =>
            onChange({ ...question, explanation: e.target.value })
          }
          placeholder="تفسير الإجابة (اختياري — يظهر للطالب عند المراجعة)..."
          className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-700 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] outline-none"
        />
      </div>
    </div>
  );
}
