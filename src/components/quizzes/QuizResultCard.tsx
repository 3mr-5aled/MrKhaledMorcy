"use client";

import QuizAnswerReviewItem from "@/components/quizzes/QuizAnswerReviewItem";
import type { PublicAttemptResultDTO } from "@/types/quiz";
import {
  ArrowRight,
  Award,
  Clock,
  EyeOff,
  FileSearch,
  Home,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import type React from "react";

interface QuizResultCardProps {
  result: PublicAttemptResultDTO;
  studentPhone?: string;
  previewMode?: boolean;
  onRetryPreview?: () => void;
  onExitPreview?: () => void;
  previewControls?: React.ReactNode;
}

export default function QuizResultCard({
  result,
  studentPhone,
  previewMode = false,
  onRetryPreview,
  onExitPreview,
  previewControls,
}: QuizResultCardProps) {
  const isHidden = result.resultVisibility === "AFTER_MANUAL_RELEASE";
  const isScoreOnly = result.resultVisibility === "IMMEDIATE_SCORE_ONLY";
  const isPending = result.gradingStatus === "PENDING_REVIEW";
  const pct = Math.round(result.percentage ?? 0);

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 sm:py-10 space-y-6">
      {previewControls}

      {/* Score Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 text-center space-y-4">
        <div
          className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center ${
            isHidden
              ? "bg-[#1B9AAA]/10 text-[#1B9AAA]"
              : isPending
                ? "bg-[#FFC43D]/20 text-amber-700"
                : pct >= 70
                  ? "bg-[#06D6A0]/15 text-[#06D6A0]"
                  : "bg-[#EF476F]/15 text-[#EF476F]"
          }`}
        >
          {isHidden ? (
            <EyeOff className="w-8 h-8" />
          ) : isPending ? (
            <Clock className="w-8 h-8" />
          ) : (
            <Award className="w-8 h-8" />
          )}
        </div>

        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
            {result.quizTitle}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {previewMode
              ? "نتيجة محاكاة تجريبية للمعلم (لم يتم الحفظ في قاعدة البيانات)"
              : `تم استلام إجابتك بنجاح (المحاولة #${result.attemptNumber})`}
          </p>
        </div>

        {isHidden ? (
          <div className="p-4 rounded-2xl bg-[#1B9AAA]/10 text-[#1B9AAA] text-sm font-semibold">
            سيتم إعلان الدرجة والإجابات الصحيحة فور اعتمادها من المستر. يمكنك
            المتابعة برقم تليفونك من صفحة نتائجي.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="inline-flex items-baseline gap-2 bg-gray-50 px-6 py-4 rounded-2xl border border-gray-200">
              <span className="text-3xl sm:text-4xl font-extrabold text-[#1B9AAA]">
                {result.totalScore}
              </span>
              <span className="text-lg font-bold text-gray-400">
                / {result.maxScore}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-sm font-bold bg-[#06D6A0]/15 text-emerald-800 mr-2">
                {pct}%
              </span>
            </div>

            {isPending && (
              <div className="p-3 rounded-2xl bg-[#FFC43D]/15 border border-[#FFC43D]/40 text-amber-900 text-xs sm:text-sm font-semibold">
                الدرجة الظاهرة هي درجة الأسئلة التلقائية فقط — جاري مراجعة
                وتصحيح الأسئلة المقالية بواسطة المستر.
              </div>
            )}

            {isScoreOnly && (
              <div className="p-3 rounded-2xl bg-gray-100 text-gray-700 text-xs sm:text-sm font-semibold">
                الإجابات الصحيحة مخفية حالياً بأمر المستر وستظهر في صفحة نتائجي
                عند إتاحتها.
              </div>
            )}

            {result.teacherFeedback && (
              <div className="p-4 rounded-2xl bg-[#1B9AAA]/5 border border-[#1B9AAA]/20 text-right">
                <div className="text-xs font-bold text-[#1B9AAA] mb-1">
                  ملاحظة المستر:
                </div>
                <p className="text-sm text-gray-800">
                  {result.teacherFeedback}
                </p>
              </div>
            )}
          </div>
        )}

        {previewMode ? (
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            {onRetryPreview && (
              <button
                type="button"
                onClick={onRetryPreview}
                className="flex-1 py-3 px-4 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة المعاينة</span>
              </button>
            )}
            {onExitPreview && (
              <button
                type="button"
                onClick={onExitPreview}
                className="flex-1 py-3 px-4 border-2 border-gray-200 text-gray-700 rounded-xl font-bold text-sm flex items-center justify-center gap-2 hover:bg-gray-50"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة للمحرر</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href={
                studentPhone
                  ? `/quizzes/results?phone=${encodeURIComponent(studentPhone)}`
                  : "/quizzes/results"
              }
              className="flex-1 py-3 px-4 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2"
            >
              <FileSearch className="w-4 h-4" />
              <span>صفحة نتائجي</span>
            </Link>
            <Link
              href="/quizzes"
              className="flex-1 py-3 px-4 border-2 border-gray-200 text-gray-700 rounded-xl font-bold text-sm flex items-center justify-center gap-2 hover:bg-gray-50"
            >
              <Home className="w-4 h-4" />
              <span>العودة للاختبارات</span>
            </Link>
          </div>
        )}
      </div>

      {/* Question-by-question review */}
      {result.answers && result.answers.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-gray-900 px-1">
            مراجعة الإجابات ({result.answers.length} سؤال)
          </h2>

          {result.answers.map((ans, idx) => (
            <QuizAnswerReviewItem
              key={ans.id}
              questionNumber={idx + 1}
              answer={ans}
              variant="card"
            />
          ))}
        </div>
      )}
    </div>
  );
}
