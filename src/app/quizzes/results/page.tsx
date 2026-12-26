"use client";

import QuizAnswerReviewItem from "@/components/quizzes/QuizAnswerReviewItem";
import { formatEgyptDate } from "@/lib/dateUtils";
import type { PublicAttemptResultDTO } from "@/types/quiz";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  EyeOff,
  Loader2,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";

interface ResultsResponse {
  found: boolean;
  phone: string;
  participant: {
    id: string;
    name: string;
    phone: string;
    grade: { id: string; name: string } | null;
    totalAttempts: number;
    averagePercentage: number | null;
  } | null;
  attempts: PublicAttemptResultDTO[];
}

function ResultsContent() {
  const searchParams = useSearchParams();
  const initialPhone = searchParams.get("phone") || "";
  const [phoneInput, setPhoneInput] = useState(initialPhone);
  const [data, setData] = useState<ResultsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(() => Boolean(initialPhone.trim()));
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAllByAttempt, setShowAllByAttempt] = useState<
    Record<string, boolean>
  >({});

  const isMistake = (ans: {
    isCorrect?: boolean | null;
    pointsAwarded: number;
    maxPoints: number;
    isManuallyGraded?: boolean;
  }) => {
    if (ans.isCorrect === null && !ans.isManuallyGraded) return false;
    return (
      ans.isCorrect === false ||
      (ans.maxPoints > 0 && ans.pointsAwarded < ans.maxPoints)
    );
  };

  const performLookup = useCallback(async (phoneToSearch: string) => {
    const trimmed = phoneToSearch.trim();
    if (!trimmed) return;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/quiz-public/results?phone=${encodeURIComponent(trimmed)}`,
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "تعذر البحث عن النتائج");
      }
      setData(json);
      setExpandedId(null);
      setShowAllByAttempt({});
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : "حدث خطأ أثناء البحث");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const trimmed = initialPhone.trim();
    if (!trimmed) return;

    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch(
          `/api/quiz-public/results?phone=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal },
        );
        const json = await res.json();
        if (controller.signal.aborted) return;
        if (!res.ok) {
          throw new Error(json.error || "تعذر البحث عن النتائج");
        }
        setPhoneInput(initialPhone);
        setError(null);
        setData(json);
        setExpandedId(null);
        setShowAllByAttempt({});
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setData(null);
        setError(err instanceof Error ? err.message : "حدث خطأ أثناء البحث");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [initialPhone]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLookup(phoneInput);
  };

  return (
    <div className="min-h-screen bg-gray-50 pt-24 pb-16 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/quizzes"
            className="text-sm font-bold text-gray-600 hover:text-[#1B9AAA]"
          >
            ← العودة للاختبارات
          </Link>
        </div>

        {/* Search Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 space-y-4">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-[#1B9AAA]/10 text-[#1B9AAA] flex items-center justify-center mx-auto">
              <Award className="w-7 h-7" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
              نتائجي وتطور مستواي
            </h1>
            <p className="text-sm text-gray-600">
              أدخل رقم الموبايل الذي سجلت به في الاختبار لعرض درجاتك وتصحيح المستر
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <input
              type="tel"
              inputMode="tel"
              dir="ltr"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="01012345678"
              className="flex-1 px-4 py-3.5 text-base border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none text-left"
              required
            />
            <button
              type="submit"
              disabled={isLoading}
              className="px-6 py-3.5 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold text-base flex items-center justify-center gap-2 hover:shadow-lg transition-all disabled:opacity-60"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Search className="w-5 h-5" />
              )}
              <span>عرض النتائج</span>
            </button>
          </form>

          {error && (
            <div className="p-3.5 rounded-xl bg-[#EF476F]/10 border border-[#EF476F]/30 text-[#EF476F] text-sm font-semibold flex items-center gap-2">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Participant Results */}
        {data && !data.found && (
          <div className="bg-white rounded-3xl p-8 text-center border border-gray-100 text-gray-600">
            لا توجد اختبارات مسجلة لهذا الرقم (
            <span dir="ltr" className="font-bold">
              {data.phone}
            </span>
            ) حتى الآن.
          </div>
        )}

        {data?.found && data.participant && (
          <div className="space-y-4">
            {/* Summary Banner */}
            <div className="bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-3xl p-5 sm:p-6 shadow-md flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-extrabold">
                  {data.participant.name}
                </h2>
                <p className="text-sm text-white/90" dir="ltr">
                  {data.participant.phone}
                  {data.participant.grade && ` • ${data.participant.grade.name}`}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-center bg-white/15 px-4 py-2 rounded-2xl">
                  <div className="text-xs text-white/80">الاختبارات</div>
                  <div className="text-lg font-extrabold">
                    {data.participant.totalAttempts}
                  </div>
                </div>
                {data.participant.averagePercentage !== null && (
                  <div className="text-center bg-white/15 px-4 py-2 rounded-2xl">
                    <div className="text-xs text-white/80">المتوسط</div>
                    <div className="text-lg font-extrabold">
                      {data.participant.averagePercentage}%
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Attempt Accordions */}
            {data.attempts.map((attempt) => {
              const isExpanded = expandedId === attempt.attemptId;
              const isHidden =
                attempt.resultVisibility === "AFTER_MANUAL_RELEASE";
              const isPending = attempt.gradingStatus === "PENDING_REVIEW";

              return (
                <div
                  key={attempt.attemptId}
                  className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(isExpanded ? null : attempt.attemptId)
                    }
                    className="w-full p-4 sm:p-5 text-right flex items-center justify-between gap-3 hover:bg-gray-50 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-gray-900 text-base">
                        {attempt.quizTitle}
                      </div>
                      <div className="text-xs text-gray-500 flex flex-wrap items-center gap-2">
                        <span>{formatEgyptDate(attempt.submittedAt)}</span>
                        <span>• محاولة #{attempt.attemptNumber}</span>
                        {isPending && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFC43D]/20 text-amber-800 font-bold">
                            <Clock className="w-3 h-3" />
                            <span>بانتظار تصحيح المقالي</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {isHidden ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gray-100 text-gray-600 text-xs font-bold">
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>قيد المراجعة</span>
                        </span>
                      ) : (
                        <div className="text-left">
                          <div className="font-extrabold text-[#1B9AAA] text-base">
                            {attempt.totalScore} / {attempt.maxScore}
                          </div>
                          <div className="text-xs font-bold text-gray-500">
                            {Math.round(attempt.percentage ?? 0)}%
                          </div>
                        </div>
                      )}
                      {isExpanded ? (
                        <ChevronUp className="w-5 h-5 text-gray-400" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-gray-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="p-4 sm:p-5 pt-0 border-t border-gray-100 space-y-3">
                      {isHidden && (
                        <p className="text-sm text-gray-600 pt-3">
                          سيتم إظهار الدرجة والتفاصيل فور اعتمادها من المستر.
                        </p>
                      )}

                      {attempt.teacherFeedback && (
                        <div className="mt-3 p-3 rounded-xl bg-[#1B9AAA]/5 border border-[#1B9AAA]/20 text-sm">
                          <strong className="text-[#1B9AAA]">
                            ملاحظة المستر:
                          </strong>{" "}
                          {attempt.teacherFeedback}
                        </div>
                      )}

                      {attempt.resultVisibility === "IMMEDIATE_SCORE_ONLY" && (
                        <p className="text-xs text-gray-500 pt-3">
                          الإجابات الصحيحة مخفية حالياً بأمر المستر.
                        </p>
                      )}

                      {attempt.answers &&
                        attempt.answers.length > 0 &&
                        (() => {
                          const indexedAnswers = attempt.answers.map(
                            (ans, idx) => ({
                              ans,
                              originalIndex: idx + 1,
                            }),
                          );
                          const mistakes = indexedAnswers.filter((item) =>
                            isMistake(item.ans),
                          );
                          const showAll =
                            showAllByAttempt[attempt.attemptId] ?? false;
                          const visibleItems = showAll
                            ? indexedAnswers
                            : mistakes;

                          return (
                            <>
                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setShowAllByAttempt((prev) => ({
                                      ...prev,
                                      [attempt.attemptId]: false,
                                    }))
                                  }
                                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                                    !showAll
                                      ? "bg-[#EF476F]/15 text-[#EF476F] border border-[#EF476F]/30"
                                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                  }`}
                                >
                                  الأخطاء فقط ({mistakes.length})
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setShowAllByAttempt((prev) => ({
                                      ...prev,
                                      [attempt.attemptId]: true,
                                    }))
                                  }
                                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                                    showAll
                                      ? "bg-[#1B9AAA]/15 text-[#1B9AAA] border border-[#1B9AAA]/30"
                                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                  }`}
                                >
                                  كل الأسئلة ({indexedAnswers.length})
                                </button>
                              </div>

                              {!showAll && mistakes.length === 0 ? (
                                <div className="mt-3 p-4 rounded-xl bg-[#06D6A0]/10 border border-[#06D6A0]/30 text-emerald-900 text-sm font-bold flex items-center gap-2">
                                  <CheckCircle2 className="w-5 h-5 text-[#06D6A0] flex-shrink-0" />
                                  <span>
                                    ممتاز! لم تخطئ في أي سؤال في هذا الاختبار.
                                  </span>
                                </div>
                              ) : (
                                <div className="mt-3 space-y-3">
                                  {visibleItems.map(
                                    ({ ans, originalIndex }) => (
                                      <QuizAnswerReviewItem
                                        key={ans.id}
                                        questionNumber={originalIndex}
                                        answer={ans}
                                        variant="compact"
                                      />
                                    ),
                                  )}
                                </div>
                              )}
                            </>
                          );
                        })()}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function QuizResultsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#1B9AAA]" />
        </div>
      }
    >
      <ResultsContent />
    </Suspense>
  );
}
