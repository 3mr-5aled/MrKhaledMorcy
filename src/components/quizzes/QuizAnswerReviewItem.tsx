"use client";

import RichTextDisplay from "@/components/quizzes/RichTextDisplay";
import type { AttemptAnswerReviewDTO } from "@/types/quiz";
import { CheckCircle2, XCircle } from "lucide-react";
import type React from "react";

export type QuizReviewAnswerData = Omit<
  AttemptAnswerReviewDTO,
  "id" | "questionId" | "isManuallyGraded"
>;

export type QuizReviewVariant = "card" | "compact" | "grading";

interface VariantStyleConfig {
  container: (highlightManual: boolean) => string;
  scoreBadge: (isCorrect?: boolean | null) => string;
  optionsList: string;
  optionRow: string;
  neutralOptionBg: string;
  textBoxBg: string;
  showTextLabel: boolean;
  emptyTextLabel: string;
  showStudentSupplements: boolean;
  iconOnlyWhenPicked: boolean;
}

const VARIANT_CONFIG: Record<QuizReviewVariant, VariantStyleConfig> = {
  card: {
    container: () =>
      "bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 space-y-3",
    scoreBadge: (isCorrect) =>
      isCorrect === true
        ? "bg-[#06D6A0]/15 text-emerald-800"
        : isCorrect === false
          ? "bg-[#EF476F]/15 text-[#EF476F]"
          : "bg-[#FFC43D]/20 text-amber-800",
    optionsList: "space-y-2 text-sm",
    optionRow: "p-3 rounded-xl",
    neutralOptionBg: "bg-gray-50 border-gray-200",
    textBoxBg: "bg-gray-50",
    showTextLabel: true,
    emptyTextLabel: "لم يتم الإجابة",
    showStudentSupplements: true,
    iconOnlyWhenPicked: false,
  },
  compact: {
    container: () =>
      "p-3.5 rounded-xl bg-gray-50 border border-gray-200 space-y-2 text-sm",
    scoreBadge: () => "bg-white border border-gray-200 text-gray-800",
    optionsList: "space-y-1.5 text-xs sm:text-sm",
    optionRow: "px-3 py-2 rounded-lg",
    neutralOptionBg: "bg-white border-gray-200",
    textBoxBg: "bg-white",
    showTextLabel: false,
    emptyTextLabel: "لم يتم الإجابة",
    showStudentSupplements: true,
    iconOnlyWhenPicked: false,
  },
  grading: {
    container: (highlightManual) =>
      `rounded-2xl border p-4 space-y-3 ${
        highlightManual
          ? "border-[#1B9AAA]/40 bg-[#1B9AAA]/5"
          : "border-gray-200 bg-white"
      }`,
    scoreBadge: () => "bg-gray-100 text-gray-700",
    optionsList: "space-y-1.5 text-xs sm:text-sm",
    optionRow: "px-3 py-2 rounded-lg",
    neutralOptionBg: "bg-gray-50 border-gray-200",
    textBoxBg: "bg-white",
    showTextLabel: false,
    emptyTextLabel: "لم يجب الطالب",
    showStudentSupplements: false,
    iconOnlyWhenPicked: true,
  },
};

export interface QuizAnswerReviewItemProps {
  questionNumber: number;
  answer: QuizReviewAnswerData;
  variant?: QuizReviewVariant;
  highlightManual?: boolean;
  footerSlot?: React.ReactNode;
}

export default function QuizAnswerReviewItem({
  questionNumber,
  answer,
  variant = "card",
  highlightManual = false,
  footerSlot,
}: QuizAnswerReviewItemProps) {
  const cfg = VARIANT_CONFIG[variant];

  return (
    <div dir="ltr" className={`${cfg.container(highlightManual)} text-left`}>
      {/* Dedicated Top Meta Row: Q# on left, Score badge on right */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-100">
        <span className="inline-flex items-center justify-center px-2.5 h-6 rounded-lg bg-[#1B9AAA]/10 text-[#1B9AAA] text-xs font-extrabold">
          Q{questionNumber}
        </span>
        <span
          className={`px-2.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${cfg.scoreBadge(answer.isCorrect)}`}
        >
          {answer.pointsAwarded} / {answer.maxPoints}
        </span>
      </div>

      {/* Full-width Left-Aligned Question Prompt */}
      <div className="font-bold text-gray-900 text-sm sm:text-base leading-relaxed text-left">
        <RichTextDisplay
          content={answer.prompt}
          as="div"
          dir="ltr"
          className="text-left"
        />
      </div>

      {answer.imageUrl && (
        <img
          src={answer.imageUrl}
          alt={`صورة السؤال ${questionNumber}`}
          className="max-h-56 rounded-xl border border-gray-100 object-contain"
        />
      )}

      {(answer.type === "SINGLE_CHOICE" ||
        answer.type === "MULTIPLE_CHOICE") && (
        <div className={cfg.optionsList}>
          {answer.options.map((opt) => {
            const picked = answer.selectedOptions.includes(opt.id);
            const isOptCorrect = answer.correctAnswers?.includes(opt.id);
            const showCorrectIcon = cfg.iconOnlyWhenPicked
              ? picked && isOptCorrect
              : isOptCorrect;
            const showWrongIcon = picked && !isOptCorrect;

            return (
              <div
                key={opt.id}
                className={`${cfg.optionRow} border flex items-center justify-between gap-2 text-left ${
                  isOptCorrect
                    ? "bg-[#06D6A0]/10 border-[#06D6A0] font-semibold"
                    : picked
                      ? "bg-[#EF476F]/10 border-[#EF476F]"
                      : cfg.neutralOptionBg
                }`}
              >
                <span className="text-left flex-1">{opt.text}</span>
                {showCorrectIcon ? (
                  <CheckCircle2 className="w-4 h-4 text-[#06D6A0] flex-shrink-0" />
                ) : showWrongIcon ? (
                  <XCircle className="w-4 h-4 text-[#EF476F] flex-shrink-0" />
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {(answer.type === "SHORT_ANSWER" || answer.type === "ESSAY") && (
        <div className="space-y-2 text-sm">
          <div className={`p-3 rounded-xl border border-gray-200 ${cfg.textBoxBg}`}>
            {cfg.showTextLabel && (
              <div dir="rtl" className="text-xs text-gray-500 mb-1 text-right">
                إجابتك:
              </div>
            )}
            <div dir="ltr" className="whitespace-pre-wrap text-gray-900 text-left">
              {answer.textAnswer ? (
                answer.textAnswer
              ) : (
                <span dir="rtl" className="text-gray-400">
                  {cfg.emptyTextLabel}
                </span>
              )}
            </div>
          </div>
          {cfg.showStudentSupplements &&
            answer.correctAnswers &&
            answer.correctAnswers.length > 0 && (
              <div className="p-3 rounded-xl bg-[#06D6A0]/10 border border-[#06D6A0]/40">
                <div
                  dir="rtl"
                  className="text-xs text-emerald-800 font-bold mb-1 text-right"
                >
                  الإجابة النموذجية:
                </div>
                <div
                  dir="ltr"
                  className="text-emerald-900 font-semibold text-left"
                >
                  {answer.correctAnswers.join(" / ")}
                </div>
              </div>
            )}
        </div>
      )}

      {cfg.showStudentSupplements && answer.feedback && (
        <div
          dir="rtl"
          className="p-3 rounded-xl bg-[#1B9AAA]/5 border border-[#1B9AAA]/20 text-xs sm:text-sm text-gray-800 text-right"
        >
          <strong className="text-[#1B9AAA]">تعليق المستر:</strong>{" "}
          {answer.feedback}
        </div>
      )}

      {cfg.showStudentSupplements && answer.explanation && (
        <div
          dir="rtl"
          className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/70 text-xs sm:text-sm text-amber-950 text-right"
        >
          <strong>التفسير:</strong>{" "}
          <RichTextDisplay content={answer.explanation} as="span" />
        </div>
      )}

      {footerSlot && <div dir="rtl">{footerSlot}</div>}
    </div>
  );
}
