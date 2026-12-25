"use client";

import RichTextDisplay from "@/components/quizzes/RichTextDisplay";
import { stripRichTextToPlainText } from "@/lib/quizRichText";
import type {
  NativeQuizDTO,
  QuizQuestionDTO,
  QuizSectionDTO,
  StoredQuizAnswer,
} from "@/types/quiz";
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Flag,
  KeyRound,
  Loader2,
  Maximize2,
  Send,
  ShieldAlert,
  WifiOff,
  X,
  ZoomIn,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

export function isQuestionAnswered(
  q: QuizQuestionDTO,
  answersMap: Record<string, StoredQuizAnswer>,
): boolean {
  if (!q.id) return false;
  const ans = answersMap[q.id];
  if (!ans) return false;
  if (q.type === "SINGLE_CHOICE" || q.type === "MULTIPLE_CHOICE") {
    return ans.selectedOptions.length > 0;
  }
  return ans.textAnswer.trim().length > 0;
}

interface QuizTakingViewProps {
  quiz: NativeQuizDTO;
  orderedSections: QuizSectionDTO[];
  allQuestions: QuizQuestionDTO[];
  answers: Record<string, StoredQuizAnswer>;
  flaggedQuestions: string[];
  remainingSeconds: number | null;
  isSubmitting: boolean;
  submitError: string | null;
  onSingleOption: (questionId: string, optionId: string) => void;
  onToggleMultiOption: (
    questionId: string,
    optionId: string,
    maxSelections: number,
  ) => void;
  onTextResponse: (questionId: string, text: string) => void;
  onToggleFlag: (questionId: string) => void;
  onSubmit: () => void;
  /** Student-mode offline resilience */
  isOffline?: boolean;
  /** Preview-only switches */
  previewMode?: boolean;
  mobileFrame?: boolean;
  showAnswerKey?: boolean;
  stickyTopClass?: string;
}

function formatTimer(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function QuizTakingView({
  quiz,
  orderedSections,
  allQuestions,
  answers,
  flaggedQuestions,
  remainingSeconds,
  isSubmitting,
  submitError,
  onSingleOption,
  onToggleMultiOption,
  onTextResponse,
  onToggleFlag,
  onSubmit,
  isOffline = false,
  previewMode = false,
  mobileFrame = false,
  showAnswerKey = false,
  stickyTopClass = "top-0",
}: QuizTakingViewProps) {
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [expandedPassage, setExpandedPassage] = useState<{
    title?: string | null;
    passageText?: string | null;
    passageImage?: string | null;
  } | null>(null);
  const [zoomImage, setZoomImage] = useState<string | null>(null);
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [showMobileFlagsModal, setShowMobileFlagsModal] = useState(false);

  const answeredCount = useMemo(
    () => allQuestions.filter((q) => isQuestionAnswered(q, answers)).length,
    [allQuestions, answers],
  );

  const unansweredRequired = useMemo(() => {
    const missing: Array<{ qId: string; qNum: number }> = [];
    let qCounter = 0;
    for (const sec of orderedSections) {
      for (const q of sec.questions) {
        qCounter += 1;
        if (q.isRequired && q.id && !isQuestionAnswered(q, answers)) {
          missing.push({ qId: q.id, qNum: qCounter });
        }
      }
    }
    return missing;
  }, [orderedSections, answers]);

  // Track active section while scrolling
  useEffect(() => {
    if (orderedSections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute("data-section-idx"));
            if (!Number.isNaN(idx)) {
              setActiveSectionIdx(idx);
            }
          }
        }
      },
      { rootMargin: "-120px 0px -55% 0px", threshold: 0.05 },
    );

    const nodes = document.querySelectorAll("[data-section-idx]");
    nodes.forEach((node) => observer.observe(node));

    return () => observer.disconnect();
  }, [orderedSections.length]);

  const scrollToSection = (idx: number) => {
    setActiveSectionIdx(idx);
    const el = document.getElementById(`quiz-section-${idx}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const scrollToQuestion = (qId: string) => {
    setShowMobileFlagsModal(false);
    setShowConfirmSubmit(false);
    const el = document.getElementById(`quiz-question-${qId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const getSectionAnsweredCount = (sec: QuizSectionDTO) =>
    sec.questions.filter((q) => isQuestionAnswered(q, answers)).length;

  const flaggedItems = useMemo(() => {
    const flagSet = new Set(flaggedQuestions);
    const items: Array<{
      qId: string;
      qNum: number;
      sectionTitle: string;
      plainPrompt: string;
    }> = [];
    let qCounter = 0;
    orderedSections.forEach((sec, sIdx) => {
      const secTitle = sec.title || `القسم ${sIdx + 1}`;
      sec.questions.forEach((q) => {
        qCounter += 1;
        const qId = q.id || `q-${qCounter}`;
        if (flagSet.has(qId)) {
          items.push({
            qId,
            qNum: qCounter,
            sectionTitle: secTitle,
            plainPrompt: stripRichTextToPlainText(q.prompt, {
              singleLine: true,
            }),
          });
        }
      });
    });
    return items;
  }, [orderedSections, flaggedQuestions]);

  const getSectionFlaggedCount = (sec: QuizSectionDTO) => {
    const flagSet = new Set(flaggedQuestions);
    return sec.questions.filter((q) => q.id && flagSet.has(q.id)).length;
  };

  const sectionStartOffsets = useMemo(() => {
    const offsets: number[] = [];
    let total = 0;
    for (const sec of orderedSections) {
      offsets.push(total);
      total += sec.questions.length;
    }
    return offsets;
  }, [orderedSections]);

  const handleConfirmSubmit = () => {
    setShowConfirmSubmit(false);
    onSubmit();
  };

  return (
    <div className={mobileFrame ? "bg-gray-50 pb-8" : "min-h-screen bg-gray-50 pb-14"}>
      {/* Compact Sticky Top Bar */}
      <header
        className={`sticky ${stickyTopClass} z-30 bg-white/95 backdrop-blur border-b border-gray-200 shadow-sm`}
      >
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-gray-900 truncate">
              {quiz.title || "اختبار بدون عنوان"}
            </div>
            <div className="text-xs text-gray-500">
              تمت الإجابة على {answeredCount} من {allQuestions.length}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {flaggedItems.length > 0 && (
              <button
                type="button"
                onClick={() => setShowMobileFlagsModal(true)}
                className={`${mobileFrame ? "" : "lg:hidden"} px-2.5 py-1.5 rounded-xl bg-[#FFC43D]/25 border border-[#FFC43D] text-amber-900 text-xs font-extrabold flex items-center gap-1 whitespace-nowrap`}
                title="الأسئلة المُعلّمة للمراجعة"
              >
                <Flag className="w-3.5 h-3.5 fill-amber-500 text-amber-600" />
                <span>{flaggedItems.length}</span>
              </button>
            )}
            {remainingSeconds !== null && (
              <div
                className={`px-3 py-1.5 rounded-xl text-sm font-extrabold flex items-center gap-1.5 whitespace-nowrap ${
                  isOffline
                    ? "bg-amber-100 text-amber-900 border border-amber-300"
                    : remainingSeconds <= 60
                      ? "bg-[#EF476F]/15 text-[#EF476F] animate-pulse"
                      : remainingSeconds <= 300
                        ? "bg-[#FFC43D]/20 text-amber-800"
                        : "bg-[#1B9AAA]/10 text-[#1B9AAA]"
                }`}
                title={
                  isOffline
                    ? "تم إيقاف المؤقت مؤقتاً بسبب انقطاع الإنترنت"
                    : "الوقت المتبقي"
                }
              >
                {isOffline ? (
                  <WifiOff className="w-4 h-4 text-amber-700" />
                ) : (
                  <Clock className="w-4 h-4" />
                )}
                <span dir="ltr">{formatTimer(remainingSeconds)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Thin Progress Strip */}
        <div className="w-full h-1 bg-gray-100">
          <div
            className="h-full bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] transition-all duration-300"
            style={{
              width: `${
                allQuestions.length > 0
                  ? Math.round((answeredCount / allQuestions.length) * 100)
                  : 0
              }%`,
            }}
          />
        </div>

        {/* Mobile Section Outline Strip */}
        {orderedSections.length > 1 && (
          <div
            className={`${mobileFrame ? "" : "lg:hidden"} border-t border-gray-100 bg-gray-50/90 px-4 py-2 overflow-x-auto`}
          >
            <div className="flex items-center gap-2 min-w-max">
              {orderedSections.map((sec, sIdx) => {
                const secAnswered = getSectionAnsweredCount(sec);
                const isActive = activeSectionIdx === sIdx;
                return (
                  <button
                    key={sec.id || sIdx}
                    type="button"
                    onClick={() => scrollToSection(sIdx)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                      isActive
                        ? "bg-[#1B9AAA] text-white shadow-sm"
                        : "bg-white text-gray-700 border border-gray-200"
                    }`}
                  >
                    <span>{sec.title || `القسم ${sIdx + 1}`}</span>
                    <span
                      className={`text-[11px] ${
                        isActive ? "text-white/90" : "text-gray-400"
                      }`}
                    >
                      ({secAnswered}/{sec.questions.length})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Offline Resilience Banner */}
      {!previewMode && isOffline && (
        <div className="max-w-3xl mx-auto px-4 pt-4">
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs sm:text-sm font-semibold flex items-center gap-3 shadow-sm">
            <WifiOff className="w-5 h-5 text-amber-600 flex-shrink-0" />
            <span>
              انقطع الاتصال بالإنترنت — تم إيقاف المؤقت مؤقتاً وحفظ جميع إجاباتك
              محلياً على جهازك. يمكنك مواصلة الحل وسيُستأنف الوقت والتسليم تلقائياً
              فور عودة الاتصال.
            </span>
          </div>
        </div>
      )}

      {/* Network Retry Banner */}
      {submitError && (
        <div className="max-w-3xl mx-auto px-4 pt-4">
          <div className="p-4 rounded-2xl bg-[#EF476F]/10 border border-[#EF476F]/30 text-red-900 text-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-[#EF476F] flex-shrink-0" />
              <span>{submitError} — إجاباتك محفوظة، أعد المحاولة.</span>
            </div>
            <button
              type="button"
              onClick={onSubmit}
              className="px-4 py-2 bg-[#EF476F] text-white rounded-xl text-xs font-bold whitespace-nowrap"
            >
              إعادة الإرسال
            </button>
          </div>
        </div>
      )}

      {/* Main Exam Layout: Sticky Outline (Desktop) + Cohesive Section Boxes */}
      <div
        className={`max-w-6xl mx-auto px-4 py-5 ${
          mobileFrame ? "" : "lg:flex lg:items-start lg:gap-6"
        }`}
      >
        {/* Desktop Sticky Section Outline (Right Side in RTL) */}
        {!mobileFrame && orderedSections.length > 0 && (
          <aside className="hidden lg:block w-64 flex-shrink-0 sticky top-20">
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4 space-y-3">
              <div className="text-xs font-extrabold text-gray-500 uppercase tracking-wide">
                خريطة الأقسام ({orderedSections.length})
              </div>
              <nav className="space-y-1.5">
                {orderedSections.map((sec, sIdx) => {
                  const secAnswered = getSectionAnsweredCount(sec);
                  const secFlagged = getSectionFlaggedCount(sec);
                  const isDone =
                    sec.questions.length > 0 &&
                    secAnswered === sec.questions.length;
                  const isActive = activeSectionIdx === sIdx;
                  return (
                    <button
                      key={sec.id || sIdx}
                      type="button"
                      onClick={() => scrollToSection(sIdx)}
                      className={`w-full text-right px-3 py-2.5 rounded-xl text-sm transition-all flex items-center justify-between gap-2 ${
                        isActive
                          ? "bg-[#1B9AAA]/10 text-[#1B9AAA] font-bold border border-[#1B9AAA]/30"
                          : "text-gray-700 hover:bg-gray-50 font-semibold border border-transparent"
                      }`}
                    >
                      <span className="truncate">
                        {sec.title || `القسم ${sIdx + 1}`}
                      </span>
                      <span className="flex items-center gap-1.5 text-xs flex-shrink-0">
                        {secFlagged > 0 && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#FFC43D]/25 text-amber-800 font-bold text-[11px]">
                            <Flag className="w-2.5 h-2.5 fill-amber-500 text-amber-600" />
                            {secFlagged}
                          </span>
                        )}
                        <span
                          className={
                            isDone
                              ? "text-[#06D6A0] font-bold"
                              : "text-gray-400"
                          }
                        >
                          {secAnswered}/{sec.questions.length}
                        </span>
                        {isDone && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#06D6A0]" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </nav>

              {/* Flagged Questions Quick List */}
              <div className="pt-3 border-t border-gray-100 space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold text-amber-800">
                  <span className="flex items-center gap-1.5">
                    <Flag className="w-3.5 h-3.5 fill-amber-500 text-amber-600" />
                    <span>أسئلة للمراجعة ({flaggedItems.length})</span>
                  </span>
                </div>
                {flaggedItems.length === 0 ? (
                  <p className="text-xs text-gray-400">
                    اضغط على علم المراجعة بجانب أي سؤال لحفظه هنا والعودة إليه.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {flaggedItems.map((item) => (
                      <div
                        key={item.qId}
                        className="flex items-center gap-1 bg-amber-50/80 border border-amber-200 rounded-xl p-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => scrollToQuestion(item.qId)}
                          className="flex-1 text-right text-xs font-semibold text-amber-950 hover:text-[#1B9AAA] truncate px-1.5 py-1"
                        >
                          <span className="font-extrabold ml-1">
                            س{item.qNum}:
                          </span>
                          <span dir="auto">{item.plainPrompt}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleFlag(item.qId)}
                          className="p-1 text-amber-700 hover:text-[#EF476F] rounded-lg"
                          title="إزالة العلامة"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </aside>
        )}

        {/* Sections Wrapper */}
        <div className="flex-1 min-w-0 max-w-3xl space-y-6">
          {orderedSections.map((sec, sIdx) => {
            const secAnswered = getSectionAnsweredCount(sec);
            return (
              <section
                key={sec.id || sIdx}
                id={`quiz-section-${sIdx}`}
                data-section-idx={sIdx}
                className="bg-white rounded-3xl border-2 border-[#1B9AAA]/20 shadow-sm overflow-hidden scroll-mt-28"
              >
                {/* Section Header Band (LTR so English titles like "Choose the correct answer" sit on the left) */}
                <div
                  dir="ltr"
                  className="bg-gradient-to-r from-[#1B9AAA]/10 via-[#06D6A0]/5 to-white border-b border-[#1B9AAA]/15 px-4 sm:px-6 py-4 space-y-1.5 text-left"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        dir="rtl"
                        className="px-2.5 py-1 rounded-lg bg-[#1B9AAA] text-white text-xs font-extrabold flex-shrink-0"
                      >
                        القسم {sIdx + 1}
                      </span>
                      {sec.title && (
                        <h2 className="text-base sm:text-lg font-extrabold text-gray-900 text-left">
                          {sec.title}
                        </h2>
                      )}
                    </div>
                    <span
                      dir="rtl"
                      className="text-xs font-bold px-2.5 py-1 rounded-full bg-white border border-gray-200 text-gray-600 flex-shrink-0"
                    >
                      {secAnswered} / {sec.questions.length} مجاب
                    </span>
                  </div>
                  {sec.description && (
                    <p dir="auto" className="text-sm text-gray-600 text-left">
                      {sec.description}
                    </p>
                  )}
                </div>

                {/* Section Body: Passage + Questions Nested Inside */}
                <div className="p-3 sm:p-5 bg-gray-50/60 space-y-4">
                  {(sec.passageText || sec.passageImage) && (
                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#1B9AAA]/25 shadow-sm space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm font-extrabold text-[#1B9AAA]">
                          <BookOpen className="w-4 h-4" />
                          <span>القطعة / النص</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedPassage({
                              title: sec.title || `قطعة القسم ${sIdx + 1}`,
                              passageText: sec.passageText,
                              passageImage: sec.passageImage,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1B9AAA]/10 text-[#1B9AAA] hover:bg-[#1B9AAA]/20 text-xs font-bold transition-colors"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                          <span>تكبير</span>
                        </button>
                      </div>

                      {sec.passageText && (
                        <div
                          dir="ltr"
                          className="p-3.5 sm:p-4 rounded-xl bg-gray-50 border border-gray-200 text-sm sm:text-base leading-relaxed text-gray-800 text-left"
                        >
                          <RichTextDisplay
                            content={sec.passageText}
                            as="div"
                            dir="ltr"
                            className="text-left"
                          />
                        </div>
                      )}
                      {sec.passageImage && (
                        <button
                          type="button"
                          onClick={() => setZoomImage(sec.passageImage!)}
                          className="relative block group"
                        >
                          <img
                            src={sec.passageImage}
                            alt="صورة القطعة"
                            className="max-h-72 rounded-xl border border-gray-200 object-contain"
                          />
                          <span className="mt-1 inline-flex items-center gap-1 text-xs text-[#1B9AAA] font-semibold">
                            <ZoomIn className="w-3.5 h-3.5" />
                            <span>اضغط لتكبير الصورة</span>
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  {sec.questions.map((q, qIdx) => {
                    const qNum = (sectionStartOffsets[sIdx] ?? 0) + qIdx + 1;
                    const qId = q.id || `q-${qNum}`;
                    const currentAns = answers[qId] ?? {
                      selectedOptions: [],
                      textAnswer: "",
                    };
                    const maxSel =
                      q.type === "MULTIPLE_CHOICE"
                        ? (q.maxSelections ??
                          Math.max(1, q.correctAnswers?.length ?? 2))
                        : 1;

                    const isFlagged = flaggedQuestions.includes(qId);
                    const correctSet = new Set(q.correctAnswers ?? []);

                    return (
                      <div
                        key={qId}
                        id={`quiz-question-${qId}`}
                        dir="ltr"
                        className={`bg-white rounded-2xl p-4 sm:p-6 shadow-sm space-y-4 scroll-mt-32 transition-all text-left ${
                          isFlagged
                            ? "border-2 border-[#FFC43D] ring-2 ring-[#FFC43D]/20"
                            : "border border-gray-200"
                        }`}
                      >
                        {/* Dedicated Top Meta Row: Q# on left, Flag + Points on right — full-width prompt sits cleanly underneath */}
                        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-100">
                          <span className="inline-flex items-center justify-center px-2.5 h-7 rounded-lg bg-[#1B9AAA]/10 text-[#1B9AAA] text-xs font-extrabold">
                            Q{qNum}
                          </span>
                          <div
                            dir="rtl"
                            className="flex items-center gap-1.5 flex-shrink-0"
                          >
                            <button
                              type="button"
                              onClick={() => onToggleFlag(qId)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border transition-colors ${
                                isFlagged
                                  ? "bg-[#FFC43D]/25 border-[#FFC43D] text-amber-900"
                                  : "bg-white border-gray-200 text-gray-500 hover:text-amber-700 hover:border-amber-300"
                              }`}
                              title={
                                isFlagged
                                  ? "إزالة علامة المراجعة"
                                  : "تعليم السؤال للمراجعة لاحقاً"
                              }
                            >
                              <Flag
                                className={`w-3.5 h-3.5 ${
                                  isFlagged
                                    ? "fill-amber-500 text-amber-600"
                                    : ""
                                }`}
                              />
                              <span>{isFlagged ? "مُعلّم" : "مراجعة"}</span>
                            </button>
                            <span className="text-xs font-bold text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full whitespace-nowrap">
                              {q.points} درجة
                            </span>
                          </div>
                        </div>

                        {/* Full-width Left-Aligned Question Prompt */}
                        <div className="font-bold text-gray-900 text-base leading-relaxed text-left">
                          {q.prompt ? (
                            <RichTextDisplay
                              content={q.prompt}
                              as="div"
                              dir="ltr"
                              className="text-left"
                            />
                          ) : (
                            <span dir="rtl" className="text-amber-600 italic font-normal">
                              (سؤال بدون نص)
                            </span>
                          )}
                        </div>

                        {q.imageUrl && (
                          <button
                            type="button"
                            onClick={() => setZoomImage(q.imageUrl!)}
                            className="block text-left"
                          >
                            <img
                              src={q.imageUrl}
                              alt={`صورة السؤال ${qNum}`}
                              className="max-h-64 rounded-xl border border-gray-200 object-contain"
                            />
                            <span
                              dir="rtl"
                              className="mt-1 inline-flex items-center gap-1 text-xs text-[#1B9AAA] font-semibold"
                            >
                              <ZoomIn className="w-3.5 h-3.5" />
                              <span>اضغط لتكبير الصورة</span>
                            </span>
                          </button>
                        )}

                        {q.type === "SINGLE_CHOICE" && (
                          <div className="space-y-2.5">
                            {q.options.map((opt) => {
                              const selected =
                                currentAns.selectedOptions[0] === opt.id;
                              const isKeyCorrect =
                                showAnswerKey && correctSet.has(opt.id);
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => onSingleOption(qId, opt.id)}
                                  className={`w-full min-h-[52px] px-4 py-3 rounded-xl border-2 text-left flex items-center gap-3 transition-all active:scale-[0.99] ${
                                    selected
                                      ? "border-[#1B9AAA] bg-[#1B9AAA]/10 text-gray-900 font-bold"
                                      : isKeyCorrect
                                        ? "border-[#06D6A0] bg-[#06D6A0]/10 text-emerald-950 font-semibold"
                                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                                  }`}
                                >
                                  <span
                                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                                      selected
                                        ? "border-[#1B9AAA] bg-[#1B9AAA]"
                                        : isKeyCorrect
                                          ? "border-[#06D6A0]"
                                          : "border-gray-300"
                                    }`}
                                  >
                                    {selected && (
                                      <span className="w-2 h-2 rounded-full bg-white" />
                                    )}
                                  </span>
                                  <span className="flex-1 text-base text-left">
                                    {opt.text || (
                                      <span dir="rtl" className="text-amber-600 italic text-sm">
                                        (اختيار فارغ)
                                      </span>
                                    )}
                                  </span>
                                  {isKeyCorrect && (
                                    <span
                                      dir="rtl"
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#06D6A0]/20 text-emerald-800 text-xs font-bold flex-shrink-0"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>صحيحة</span>
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {q.type === "MULTIPLE_CHOICE" && (
                          <div className="space-y-2.5">
                            <div
                              dir="rtl"
                              className="text-xs font-bold text-[#1B9AAA] bg-[#1B9AAA]/10 px-3 py-1.5 rounded-lg inline-block"
                            >
                              {maxSel === 2
                                ? `اختر إجابتين — تم اختيار ${currentAns.selectedOptions.length} من 2`
                                : maxSel === 1
                                  ? `اختر إجابة واحدة — تم اختيار ${currentAns.selectedOptions.length} من 1`
                                  : `اختر ${maxSel} إجابات — تم اختيار ${currentAns.selectedOptions.length} من ${maxSel}`}
                            </div>
                            {q.options.map((opt) => {
                              const selected =
                                currentAns.selectedOptions.includes(opt.id);
                              const disabled =
                                !selected &&
                                currentAns.selectedOptions.length >= maxSel;
                              const isKeyCorrect =
                                showAnswerKey && correctSet.has(opt.id);
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  disabled={disabled}
                                  onClick={() =>
                                    onToggleMultiOption(qId, opt.id, maxSel)
                                  }
                                  className={`w-full min-h-[52px] px-4 py-3 rounded-xl border-2 text-left flex items-center gap-3 transition-all ${
                                    selected
                                      ? "border-[#1B9AAA] bg-[#1B9AAA]/10 text-gray-900 font-bold"
                                      : isKeyCorrect
                                        ? "border-[#06D6A0] bg-[#06D6A0]/10 text-emerald-950 font-semibold"
                                        : disabled
                                          ? "border-gray-100 bg-gray-50 text-gray-400 cursor-not-allowed"
                                          : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                                  }`}
                                >
                                  <span
                                    className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 ${
                                      selected
                                        ? "border-[#1B9AAA] bg-[#1B9AAA] text-white"
                                        : isKeyCorrect
                                          ? "border-[#06D6A0]"
                                          : "border-gray-300"
                                    }`}
                                  >
                                    {selected && (
                                      <Check className="w-3.5 h-3.5" />
                                    )}
                                  </span>
                                  <span className="flex-1 text-base text-left">
                                    {opt.text || (
                                      <span dir="rtl" className="text-amber-600 italic text-sm">
                                        (اختيار فارغ)
                                      </span>
                                    )}
                                  </span>
                                  {isKeyCorrect && (
                                    <span
                                      dir="rtl"
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#06D6A0]/20 text-emerald-800 text-xs font-bold flex-shrink-0"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>صحيحة</span>
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {q.type === "SHORT_ANSWER" && (
                          <input
                            type="text"
                            dir="ltr"
                            value={currentAns.textAnswer}
                            onChange={(e) =>
                              onTextResponse(qId, e.target.value)
                            }
                            placeholder="اكتب إجابتك القصيرة هنا..."
                            className="w-full px-4 py-3.5 text-base text-left border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                          />
                        )}

                        {q.type === "ESSAY" && (
                          <textarea
                            dir="ltr"
                            rows={5}
                            value={currentAns.textAnswer}
                            onChange={(e) =>
                              onTextResponse(qId, e.target.value)
                            }
                            placeholder="اكتب إجابتك المقالية هنا..."
                            className="w-full p-4 text-base text-left border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                          />
                        )}

                        {/* Preview-only Answer Key & Explanation Panel (Arabic RTL) */}
                        {showAnswerKey && (
                          <div
                            dir="rtl"
                            className="p-3.5 rounded-xl bg-emerald-50/80 border border-[#06D6A0]/50 space-y-1.5 text-xs sm:text-sm text-right"
                          >
                            <div className="flex items-center gap-1.5 font-extrabold text-emerald-900">
                              <KeyRound className="w-4 h-4 text-[#06D6A0]" />
                              <span>مفتاح الإجابة (للمعلم فقط)</span>
                            </div>
                            {q.type === "SHORT_ANSWER" && (
                              <div className="text-emerald-950">
                                <strong>الإجابات المقبولة:</strong>{" "}
                                {q.correctAnswers && q.correctAnswers.length > 0 ? (
                                  <span dir="auto" className="font-semibold">
                                    {q.correctAnswers.join(" / ")}
                                  </span>
                                ) : (
                                  <span className="text-amber-700 font-semibold">
                                    تصحيح يدوي بواسطة المعلم
                                  </span>
                                )}
                              </div>
                            )}
                            {q.type === "ESSAY" && (
                              <div className="text-amber-800 font-semibold">
                                سؤال مقالي — يُصحح يدوياً بواسطة المعلم.
                              </div>
                            )}
                            {q.explanation && (
                              <div className="text-amber-950 bg-amber-50/90 border border-amber-200/70 p-2.5 rounded-lg">
                                <strong>التفسير:</strong>{" "}
                                <RichTextDisplay
                                  content={q.explanation}
                                  as="span"
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* End-of-Quiz Submit Section (only at the end so students don't accidentally tap submit mid-exam) */}
          <div className="bg-white rounded-3xl border-2 border-[#1B9AAA]/25 shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-center sm:text-right space-y-1">
              <div className="text-base font-extrabold text-gray-900">
                {previewMode ? "نهاية المعاينة" : "انتهيت من الإجابة؟"}
              </div>
              <div className="text-xs sm:text-sm font-semibold text-gray-600">
                تم حل <strong className="text-[#1B9AAA]">{answeredCount}</strong>{" "}
                من {allQuestions.length} سؤال
              </div>
            </div>
            <button
              type="button"
              disabled={isSubmitting || (!previewMode && isOffline)}
              onClick={() => setShowConfirmSubmit(true)}
              className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-2xl font-bold text-base shadow-lg hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : !previewMode && isOffline ? (
                <WifiOff className="w-5 h-5" />
              ) : (
                <Send className="w-5 h-5" />
              )}
              <span>
                {!previewMode && isOffline
                  ? "بانتظار عودة الإنترنت للتسليم"
                  : previewMode
                    ? "تسليم تجريبي"
                    : "تسليم الاختبار"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Confirm Submit Modal */}
      {showConfirmSubmit && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setShowConfirmSubmit(false)}
        >
          <div
            className="bg-white rounded-t-3xl sm:rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-bold text-gray-900">
              {previewMode
                ? "تأكيد التسليم التجريبي"
                : "تأكيد تسليم الاختبار"}
            </h3>
            {previewMode && (
              <p className="text-xs font-bold text-[#1B9AAA] bg-[#1B9AAA]/10 p-3 rounded-xl border border-[#1B9AAA]/20">
                وضع المعاينة: سيتم حساب النتيجة محلياً في متصفحك فقط ولن يتم تسجيل
                أي محاولة في قاعدة البيانات.
              </p>
            )}
            {answeredCount < allQuestions.length ? (
              <p className="text-sm text-amber-800 bg-amber-50 p-3 rounded-xl border border-amber-200">
                تنبيه: لم تجب عن{" "}
                <strong>{allQuestions.length - answeredCount}</strong> سؤال بعد.
                {(previewMode || unansweredRequired.length === 0) &&
                  " هل تريد التسليم على أي حال؟"}
              </p>
            ) : (
              <p className="text-sm text-gray-600">
                أجبت عن جميع الأسئلة ({allQuestions.length}). هل أنت جاهز لتسليم
                الاختبار؟
              </p>
            )}
            {!previewMode && unansweredRequired.length > 0 && (
              <div className="p-3 rounded-xl bg-[#EF476F]/10 border border-[#EF476F]/30 space-y-2">
                <div className="text-xs font-bold text-[#EF476F] flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>
                    يجب الإجابة عن جميع الأسئلة المطلوبة قبل التسليم (
                    {unansweredRequired.length}):
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {unansweredRequired.map((item) => (
                    <button
                      key={item.qId}
                      type="button"
                      onClick={() => scrollToQuestion(item.qId)}
                      className="px-2.5 py-1 bg-white border border-[#EF476F]/40 rounded-lg text-xs font-bold text-[#EF476F] hover:bg-red-50"
                    >
                      سؤال {item.qNum}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {flaggedItems.length > 0 && (
              <div className="p-3 rounded-xl bg-[#FFC43D]/15 border border-[#FFC43D]/40 space-y-2">
                <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <Flag className="w-3.5 h-3.5 fill-amber-500 text-amber-600" />
                  <span>
                    لديك {flaggedItems.length} سؤال مُعلّم للمراجعة (اضغط
                    للعودة):
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {flaggedItems.map((item) => (
                    <button
                      key={item.qId}
                      type="button"
                      onClick={() => scrollToQuestion(item.qId)}
                      className="px-2.5 py-1 bg-white border border-amber-300 rounded-lg text-xs font-bold text-amber-900 hover:bg-amber-50"
                    >
                      سؤال {item.qNum}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmSubmit(false)}
                className="flex-1 py-3 border-2 border-gray-200 rounded-xl font-bold text-gray-700"
              >
                مراجعة الإجابات
              </button>
              <button
                type="button"
                disabled={
                  isSubmitting ||
                  (!previewMode &&
                    unansweredRequired.length > 0 &&
                    (remainingSeconds === null || remainingSeconds > 0))
                }
                onClick={handleConfirmSubmit}
                className="flex-1 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {previewMode ? "عرض النتيجة التجريبية" : "تأكيد التسليم"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Flagged Questions Modal */}
      {showMobileFlagsModal && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-[1px] z-50 flex items-center justify-center p-4"
          onClick={() => setShowMobileFlagsModal(false)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-md max-h-[80vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-amber-50/60">
              <div className="flex items-center gap-2 font-bold text-amber-950">
                <Flag className="w-4 h-4 fill-amber-500 text-amber-600" />
                <span>الأسئلة المُعلّمة للمراجعة ({flaggedItems.length})</span>
              </div>
              <button
                type="button"
                onClick={() => setShowMobileFlagsModal(false)}
                className="p-1.5 rounded-xl text-gray-500 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5">
              {flaggedItems.map((item) => (
                <div
                  key={item.qId}
                  className="flex items-center justify-between gap-2 p-3 rounded-2xl border border-amber-200 bg-amber-50/40"
                >
                  <button
                    type="button"
                    onClick={() => scrollToQuestion(item.qId)}
                    className="flex-1 text-right min-w-0"
                  >
                    <div className="text-xs font-bold text-[#1B9AAA]">
                      سؤال {item.qNum} • {item.sectionTitle}
                    </div>
                    <div
                      dir="auto"
                      className="text-sm font-semibold text-gray-900 truncate mt-0.5"
                    >
                      {item.plainPrompt}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFlag(item.qId)}
                    className="p-2 text-gray-400 hover:text-[#EF476F] rounded-xl"
                    title="إزالة العلامة"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Large Centered Passage Modal */}
      {expandedPassage && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-[2px] z-50 flex items-center justify-center p-3 sm:p-6"
          onClick={() => setExpandedPassage(null)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-4xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#1B9AAA]" />
                <h3 className="font-bold text-gray-900 text-base sm:text-lg">
                  {expandedPassage.title || "قطعة الفهم"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setExpandedPassage(null)}
                className="p-2 text-gray-500 rounded-xl hover:bg-gray-200/70 transition-colors"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 sm:p-8 overflow-y-auto space-y-5">
              {expandedPassage.passageText && (
                <div
                  dir="ltr"
                  className="text-base sm:text-lg leading-loose text-gray-800 text-left"
                >
                  <RichTextDisplay
                    content={expandedPassage.passageText}
                    as="div"
                    dir="ltr"
                    className="text-left"
                  />
                </div>
              )}
              {expandedPassage.passageImage && (
                <img
                  src={expandedPassage.passageImage}
                  alt="صورة القطعة"
                  className="w-full rounded-2xl border border-gray-200 object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tap-to-Zoom Lightbox */}
      {zoomImage && (
        <div
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
          onClick={() => setZoomImage(null)}
        >
          <button
            type="button"
            onClick={() => setZoomImage(null)}
            className="absolute top-4 left-4 p-2.5 bg-white/15 text-white rounded-full"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={zoomImage}
            alt="تكبير الصورة"
            className="max-w-full max-h-[90vh] object-contain rounded-xl"
          />
        </div>
      )}
    </div>
  );
}
