"use client";

import QuizResultCard from "@/components/quizzes/QuizResultCard";
import QuizTakingView from "@/components/quizzes/QuizTakingView";
import { validateQuizSectionsSemantics } from "@/lib/quizAuthoring";
import { simulateQuizAttempt } from "@/lib/quizEvaluation";
import {
  setSingleOptionAnswer,
  setTextAnswerValue,
  shuffleArray,
  toggleFlaggedQuestionId,
  toggleMultiOptionAnswer,
} from "@/lib/quizInteraction";
import type {
  NativeQuizDTO,
  QuizOption,
  QuizQuestionDTO,
  QuizSectionDTO,
  ResultVisibility,
  StoredQuizAnswer,
} from "@/types/quiz";
import {
  AlertTriangle,
  ArrowRight,
  Eye,
  KeyRound,
  Monitor,
  Pencil,
  RotateCcw,
  Smartphone,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

interface QuizPreviewShellProps {
  quiz: NativeQuizDTO;
  /** Used when rendered as a live overlay inside QuizBuilder */
  onClose?: () => void;
  /** Used when rendered on /admin/quizzes/[id]/preview */
  backHref?: string;
  editHref?: string;
  /** Highlights that unsaved builder changes are being previewed */
  hasUnsavedChanges?: boolean;
}

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  DRAFT: { label: "مسودة", cls: "bg-gray-700 text-gray-200" },
  SCHEDULED: { label: "مجدول", cls: "bg-[#FFC43D]/20 text-[#FFC43D]" },
  PUBLISHED: { label: "منشور", cls: "bg-[#06D6A0]/20 text-[#06D6A0]" },
};

export default function QuizPreviewShell({
  quiz,
  onClose,
  backHref = "/admin/quizzes",
  editHref,
  hasUnsavedChanges = false,
}: QuizPreviewShellProps) {
  // Normalize deterministic preview IDs so unsaved sections/questions work smoothly
  const normalizedQuiz: NativeQuizDTO = useMemo(() => {
    const sections: QuizSectionDTO[] = (quiz.sections ?? []).map(
      (sec, sIdx) => ({
        ...sec,
        id: sec.id || `preview-sec-${sIdx}`,
        questions: (sec.questions ?? []).map((q, qIdx) => ({
          ...q,
          id: q.id || `preview-q-${sIdx}-${qIdx}`,
          options: Array.isArray(q.options) ? q.options : [],
          correctAnswers: Array.isArray(q.correctAnswers)
            ? q.correctAnswers
            : [],
          maxSelections:
            q.type === "MULTIPLE_CHOICE"
              ? Math.max(1, q.correctAnswers?.length ?? 2)
              : 1,
        })),
      }),
    );
    return { ...quiz, sections };
  }, [quiz]);

  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [showAnswerKey, setShowAnswerKey] = useState(false);
  const [phase, setPhase] = useState<"taking" | "result">("taking");
  const [answers, setAnswers] = useState<Record<string, StoredQuizAnswer>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<string[]>([]);
  const [startedAt, setStartedAt] = useState<string>(() =>
    new Date().toISOString(),
  );
  const [timerSeconds, setTimerSeconds] = useState<number | null>(
    normalizedQuiz.duration ? normalizedQuiz.duration * 60 : null,
  );
  const remainingSeconds = normalizedQuiz.duration ? timerSeconds : null;
  const [previewVisibility, setPreviewVisibility] = useState<ResultVisibility>(
    normalizedQuiz.resultVisibility,
  );
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [showWarningsDetail, setShowWarningsDetail] = useState(false);

  // Build draft completeness warnings (non-blocking)
  const draftWarnings = useMemo(() => {
    const qCount = normalizedQuiz.sections.reduce(
      (sum, s) => sum + s.questions.length,
      0,
    );
    if (qCount === 0) {
      return ["لا توجد أسئلة في الاختبار بعد."];
    }
    const validation = validateQuizSectionsSemantics(normalizedQuiz.sections, {
      strict: true,
    });
    return validation.errors;
  }, [normalizedQuiz.sections]);

  // Apply optional shuffle when configured on the quiz
  const orderedSections: QuizSectionDTO[] = useMemo(() => {
    void shuffleSeed;
    return normalizedQuiz.sections.map((sec) => {
      let questions: QuizQuestionDTO[] = [...sec.questions];
      if (normalizedQuiz.shuffleQuestions) {
        questions = shuffleArray(questions);
      }
      if (normalizedQuiz.shuffleOptions) {
        questions = questions.map((q) => ({
          ...q,
          options: shuffleArray<QuizOption>(q.options),
        }));
      }
      return { ...sec, questions };
    });
  }, [
    normalizedQuiz.sections,
    normalizedQuiz.shuffleQuestions,
    normalizedQuiz.shuffleOptions,
    shuffleSeed,
  ]);

  const allQuestions = useMemo(
    () => orderedSections.flatMap((s) => s.questions),
    [orderedSections],
  );

  const handleSimulatedSubmit = useCallback(() => {
    setPreviewVisibility(normalizedQuiz.resultVisibility);
    setPhase("result");
  }, [normalizedQuiz.resultVisibility]);

  // Simulated countdown timer
  useEffect(() => {
    if (phase !== "taking" || !normalizedQuiz.duration) return;

    const totalSec = normalizedQuiz.duration * 60;
    const interval = setInterval(() => {
      const elapsed = Math.floor(
        (Date.now() - new Date(startedAt).getTime()) / 1000,
      );
      const left = Math.max(0, totalSec - elapsed);
      setTimerSeconds(left);
      if (left === 0) {
        handleSimulatedSubmit();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, normalizedQuiz.duration, startedAt, handleSimulatedSubmit]);

  const handleReset = () => {
    setAnswers({});
    setFlaggedQuestions([]);
    setStartedAt(new Date().toISOString());
    setTimerSeconds(
      normalizedQuiz.duration ? normalizedQuiz.duration * 60 : null,
    );
    setPreviewVisibility(normalizedQuiz.resultVisibility);
    setShuffleSeed((s) => s + 1);
    setPhase("taking");
  };

  const setSingleOption = (questionId: string, optionId: string) =>
    setAnswers((prev) => setSingleOptionAnswer(prev, questionId, optionId));

  const toggleMultiOption = (
    questionId: string,
    optionId: string,
    maxSelections: number,
  ) =>
    setAnswers((prev) =>
      toggleMultiOptionAnswer(prev, questionId, optionId, maxSelections),
    );

  const setTextResponse = (questionId: string, text: string) =>
    setAnswers((prev) => setTextAnswerValue(prev, questionId, text));

  const toggleFlag = (qId: string) =>
    setFlaggedQuestions((prev) => toggleFlaggedQuestionId(prev, qId));

  const simulatedResult = useMemo(() => {
    if (phase !== "result") return null;
    return simulateQuizAttempt(normalizedQuiz, answers, startedAt, {
      visibilityOverride: previewVisibility,
    });
  }, [phase, normalizedQuiz, answers, startedAt, previewVisibility]);

  const statusMeta = STATUS_LABELS[normalizedQuiz.status] ?? STATUS_LABELS.DRAFT;

  const contentBody =
    phase === "result" && simulatedResult ? (
      <QuizResultCard
        result={simulatedResult}
        previewMode
        onRetryPreview={handleReset}
        onExitPreview={onClose}
        previewControls={
          <div className="bg-slate-900 text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div className="text-xs sm:text-sm font-bold text-slate-200">
              محاكاة عرض النتيجة حسب إعداد الإظهار:
            </div>
            <select
              value={previewVisibility}
              onChange={(e) =>
                setPreviewVisibility(e.target.value as ResultVisibility)
              }
              className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs sm:text-sm font-semibold outline-none focus:ring-2 focus:ring-[#1B9AAA]"
            >
              <option value="IMMEDIATE_WITH_ANSWERS">
                الدرجة + الإجابات والتفسير
              </option>
              <option value="IMMEDIATE_SCORE_ONLY">الدرجة فقط</option>
              <option value="AFTER_MANUAL_RELEASE">
                مخفية حتى اعتماد المستر
              </option>
            </select>
          </div>
        }
      />
    ) : allQuestions.length === 0 ? (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-gray-900">
          لا توجد أسئلة للمعاينة بعد
        </h2>
        <p className="text-sm text-gray-600">
          أضف سؤالاً واحداً على الأقل في المحرر لتظهر معاينة الاختبار هنا.
        </p>
      </div>
    ) : (
      <QuizTakingView
        quiz={normalizedQuiz}
        orderedSections={orderedSections}
        allQuestions={allQuestions}
        answers={answers}
        flaggedQuestions={flaggedQuestions}
        remainingSeconds={remainingSeconds}
        isSubmitting={false}
        submitError={null}
        onSingleOption={setSingleOption}
        onToggleMultiOption={toggleMultiOption}
        onTextResponse={setTextResponse}
        onToggleFlag={toggleFlag}
        onSubmit={handleSimulatedSubmit}
        previewMode
        mobileFrame={viewport === "mobile"}
        showAnswerKey={showAnswerKey}
        stickyTopClass={viewport === "mobile" ? "top-0" : "top-14"}
      />
    );

  return (
    <div
      className={
        onClose
          ? "fixed inset-0 z-50 bg-gray-100 overflow-y-auto"
          : "min-h-screen bg-gray-100"
      }
    >
      {/* Teacher Preview Control Bar */}
      <div className="sticky top-0 z-40 bg-slate-900 text-white border-b border-slate-800 shadow-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 min-h-14 py-2 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white transition-colors"
                title="إغلاق المعاينة"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <Link
                href={backHref}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-bold transition-colors"
              >
                <ArrowRight className="w-4 h-4" />
                <span>رجوع</span>
              </Link>
            )}

            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFC43D]/20 text-[#FFC43D] text-xs font-extrabold whitespace-nowrap">
                <Eye className="w-3.5 h-3.5" />
                <span>معاينة المعلم</span>
              </span>
              <span
                className={`hidden sm:inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${statusMeta.cls}`}
              >
                {statusMeta.label}
              </span>
              {hasUnsavedChanges && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-bold whitespace-nowrap">
                  تعديلات غير محفوظة — احفظ بعد المعاينة
                </span>
              )}
              {!hasUnsavedChanges && (
                <span className="hidden md:inline text-xs text-slate-400 truncate">
                  لن يتم حفظ أي محاولات في قاعدة البيانات
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Viewport Switcher (Desktop only since small screens are already mobile) */}
            <div className="hidden md:flex items-center bg-slate-800 p-1 rounded-xl border border-slate-700">
              <button
                type="button"
                onClick={() => setViewport("desktop")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors ${
                  viewport === "desktop"
                    ? "bg-[#1B9AAA] text-white"
                    : "text-slate-300 hover:text-white"
                }`}
                title="عرض الديسكتوب"
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>ديسكتوب</span>
              </button>
              <button
                type="button"
                onClick={() => setViewport("mobile")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors ${
                  viewport === "mobile"
                    ? "bg-[#1B9AAA] text-white"
                    : "text-slate-300 hover:text-white"
                }`}
                title="معاينة بمقاس آيفون حديث (393×852)"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>آيفون (393×852)</span>
              </button>
            </div>

            {phase === "taking" && (
              <button
                type="button"
                onClick={() => setShowAnswerKey((v) => !v)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors ${
                  showAnswerKey
                    ? "bg-[#06D6A0]/20 border-[#06D6A0] text-[#06D6A0]"
                    : "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700"
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>
                  {showAnswerKey ? "إخفاء الإجابات" : "إظهار الإجابات الصحيحة"}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 transition-colors"
              title="إعادة بدء المعاينة"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">إعادة البدء</span>
            </button>

            {editHref && (
              <Link
                href={editHref}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-95"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>تعديل الاختبار</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Non-blocking Draft Completeness Banner */}
      {draftWarnings.length > 0 && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-amber-900">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>
                  تنبيه مسودة: يوجد {draftWarnings.length} ملاحظة يجب استكمالها
                  قبل النشر للطلاب.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowWarningsDetail((v) => !v)}
                className="text-xs font-extrabold text-amber-800 underline"
              >
                {showWarningsDetail ? "إخفاء التفاصيل" : "عرض التفاصيل"}
              </button>
            </div>
            {showWarningsDetail && (
              <ul className="mt-2 list-disc list-inside text-xs text-amber-800 space-y-1">
                {draftWarnings.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Preview Body (Desktop full-bleed or Exact Modern iPhone 16 / 15 Pro Frame: 393×852 CSS px) */}
      {viewport === "mobile" ? (
        <div className="py-6 px-4 flex flex-col items-center gap-3">
          <div className="text-xs font-bold text-slate-500" dir="ltr">
            iPhone 16 / 15 Pro — 393 × 852 px
          </div>
          <div className="w-[413px] max-w-full rounded-[3.2rem] border-[10px] border-slate-900 bg-slate-900 shadow-2xl overflow-hidden ring-1 ring-slate-700">
            {/* iPhone Status Bar + Dynamic Island */}
            <div className="h-11 bg-white px-6 flex items-center justify-between border-b border-gray-100 select-none" dir="ltr">
              <span className="text-xs font-bold text-gray-900">9:41</span>
              <div className="w-28 h-6 rounded-full bg-slate-950 flex items-center justify-end pr-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-slate-800 ring-1 ring-slate-700" />
              </div>
              <div className="flex items-center gap-1 text-[10px] font-bold text-gray-900">
                <span>5G</span>
                <span className="inline-block w-5 h-2.5 rounded-[3px] border border-gray-900 p-[1px]">
                  <span className="block w-full h-full bg-gray-900 rounded-[1px]" />
                </span>
              </div>
            </div>
            {/* Exact 393×852 Viewport */}
            <div className="w-[393px] max-w-full h-[852px] overflow-y-auto bg-gray-50">
              {contentBody}
            </div>
            {/* Home Indicator */}
            <div className="h-6 bg-white flex items-center justify-center border-t border-gray-100">
              <div className="w-32 h-1.5 rounded-full bg-slate-900/80" />
            </div>
          </div>
        </div>
      ) : (
        <div>{contentBody}</div>
      )}
    </div>
  );
}
