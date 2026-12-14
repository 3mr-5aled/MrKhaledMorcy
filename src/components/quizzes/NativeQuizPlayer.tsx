"use client";

import QuizResultCard from "@/components/quizzes/QuizResultCard";
import { normalizeEgyptianPhone } from "@/lib/phoneUtils";
import type {
  NativeQuizDTO,
  PublicAttemptResultDTO,
  QuizOption,
  QuizQuestionDTO,
  QuizSectionDTO,
} from "@/types/quiz";
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Flag,
  Loader2,
  Maximize2,
  Send,
  ShieldAlert,
  X,
  ZoomIn,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

interface NativeQuizPlayerProps {
  quiz: NativeQuizDTO;
}

interface StoredAnswer {
  selectedOptions: string[];
  textAnswer: string;
}

interface StoredDraft {
  startedAt: string;
  name: string;
  phone: string;
  parentPhone: string;
  answers: Record<string, StoredAnswer>;
  flaggedQuestions?: string[];
  sectionOrder?: Record<string, string[]>;
  optionOrder?: Record<string, string[]>;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function isQuestionAnswered(
  q: QuizQuestionDTO,
  answersMap: Record<string, StoredAnswer>,
): boolean {
  if (!q.id) return false;
  const ans = answersMap[q.id];
  if (!ans) return false;
  if (q.type === "SINGLE_CHOICE" || q.type === "MULTIPLE_CHOICE") {
    return ans.selectedOptions.length > 0;
  }
  return ans.textAnswer.trim().length > 0;
}

export default function NativeQuizPlayer({ quiz }: NativeQuizPlayerProps) {
  const draftKey = `quiz_draft_${quiz.id}`;

  const [phase, setPhase] = useState<"start" | "taking" | "result">("start");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [parentPhone, setParentPhone] = useState("");
  const [startError, setStartError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const [startedAt, setStartedAt] = useState<string>(() =>
    new Date().toISOString(),
  );
  const [answers, setAnswers] = useState<Record<string, StoredAnswer>>({});
  const [sectionQuestionOrder, setSectionQuestionOrder] = useState<
    Record<string, string[]>
  >({});
  const [questionOptionOrder, setQuestionOptionOrder] = useState<
    Record<string, string[]>
  >({});

  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(
    quiz.duration ? quiz.duration * 60 : null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [result, setResult] = useState<PublicAttemptResultDTO | null>(null);

  // Reading passage centered modal + image lightbox + active section tracking
  const [expandedPassage, setExpandedPassage] = useState<{
    title?: string | null;
    passageText?: string | null;
    passageImage?: string | null;
  } | null>(null);
  const [zoomImage, setZoomImage] = useState<string | null>(null);
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [flaggedQuestions, setFlaggedQuestions] = useState<string[]>([]);
  const [showMobileFlagsModal, setShowMobileFlagsModal] = useState(false);

  const autoSubmittedRef = useRef(false);
  const submittingRef = useRef(false);
  const draftPhoneRef = useRef<string | null>(null);

  // Restore draft from localStorage if present
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const draft: StoredDraft = JSON.parse(raw);
      if (quiz.duration && draft.startedAt) {
        const elapsedMs = Date.now() - new Date(draft.startedAt).getTime();
        if (Number.isNaN(elapsedMs) || elapsedMs >= quiz.duration * 60 * 1000) {
          localStorage.removeItem(draftKey);
          return;
        }
      }
      draftPhoneRef.current = draft.phone || null;
      if (draft.name) setName(draft.name);
      if (draft.phone) setPhone(draft.phone);
      if (draft.parentPhone) setParentPhone(draft.parentPhone);
      if (draft.answers) setAnswers(draft.answers);
      if (Array.isArray(draft.flaggedQuestions)) {
        setFlaggedQuestions(draft.flaggedQuestions);
      }
      if (draft.startedAt) setStartedAt(draft.startedAt);
      if (draft.sectionOrder) setSectionQuestionOrder(draft.sectionOrder);
      if (draft.optionOrder) setQuestionOptionOrder(draft.optionOrder);
    } catch {
      // Ignore corrupt draft
    }
  }, [draftKey, quiz.duration]);

  // Persist draft during exam
  useEffect(() => {
    if (phase !== "taking") return;
    try {
      const draft: StoredDraft = {
        startedAt,
        name,
        phone,
        parentPhone,
        answers,
        flaggedQuestions,
        sectionOrder: sectionQuestionOrder,
        optionOrder: questionOptionOrder,
      };
      localStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    phase,
    draftKey,
    startedAt,
    name,
    phone,
    parentPhone,
    answers,
    flaggedQuestions,
    sectionQuestionOrder,
    questionOptionOrder,
  ]);

  // Build ordered sections & questions respecting persisted shuffle orders
  const orderedSections: QuizSectionDTO[] = useMemo(() => {
    return (quiz.sections || []).map((sec, sIdx) => {
      const secKey = sec.id || `sec-${sIdx}`;
      const qOrder = sectionQuestionOrder[secKey];
      let questions = [...(sec.questions || [])];

      if (qOrder && qOrder.length === questions.length) {
        const qMap = new Map(questions.map((q) => [q.id || "", q]));
        const reordered = qOrder
          .map((id) => qMap.get(id))
          .filter(Boolean) as QuizQuestionDTO[];
        if (reordered.length === questions.length) {
          questions = reordered;
        }
      }

      questions = questions.map((q) => {
        const oOrder = q.id ? questionOptionOrder[q.id] : undefined;
        let opts = Array.isArray(q.options) ? [...q.options] : [];
        if (oOrder && oOrder.length === opts.length) {
          const oMap = new Map(opts.map((o) => [o.id, o]));
          const reorderedOpts = oOrder
            .map((id) => oMap.get(id))
            .filter(Boolean) as QuizOption[];
          if (reorderedOpts.length === opts.length) {
            opts = reorderedOpts;
          }
        }
        return { ...q, options: opts };
      });

      return { ...sec, questions };
    });
  }, [quiz.sections, sectionQuestionOrder, questionOptionOrder]);

  const allQuestions = useMemo(
    () => orderedSections.flatMap((s) => s.questions),
    [orderedSections],
  );

  const answeredCount = useMemo(() => {
    return allQuestions.filter((q) => isQuestionAnswered(q, answers)).length;
  }, [allQuestions, answers]);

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

  const submitAttempt = useCallback(async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    autoSubmittedRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    setShowConfirmSubmit(false);

    try {
      const payload = {
        quizId: quiz.id,
        name: name.trim(),
        phone,
        parentPhone: parentPhone.trim() || null,
        startedAt,
        answers: allQuestions
          .filter((q) => q.id)
          .map((q) => ({
            questionId: q.id!,
            selectedOptions: answers[q.id!]?.selectedOptions ?? [],
            textAnswer: answers[q.id!]?.textAnswer ?? null,
          })),
      };

      const res = await fetch("/api/quiz-public/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "تعذر تسليم الاختبار، حاول مرة أخرى");
      }

      try {
        localStorage.removeItem(draftKey);
      } catch {
        // Ignore
      }

      setResult(data);
      setPhase("result");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const stillHasTime =
        !quiz.duration ||
        Date.now() - new Date(startedAt).getTime() < quiz.duration * 60 * 1000;
      if (stillHasTime) {
        autoSubmittedRef.current = false;
      }
      setSubmitError(
        err instanceof Error ? err.message : "حدث خطأ في الاتصال بالشبكة",
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [
    quiz.id,
    quiz.duration,
    name,
    phone,
    parentPhone,
    startedAt,
    allQuestions,
    answers,
    draftKey,
  ]);

  // Live countdown timer when duration is set
  useEffect(() => {
    if (phase !== "taking" || !quiz.duration) return;

    const totalSec = quiz.duration * 60;
    const tick = () => {
      const elapsed = Math.floor(
        (Date.now() - new Date(startedAt).getTime()) / 1000,
      );
      const left = Math.max(0, totalSec - elapsed);
      setRemainingSeconds(left);

      if (left === 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        submitAttempt();
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [phase, quiz.duration, startedAt, submitAttempt]);

  const handleStartQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setStartError(null);

    if (name.trim().length < 2) {
      setStartError("يرجى كتابة اسمك بالكامل");
      return;
    }

    const normalized = normalizeEgyptianPhone(phone);
    if (!normalized) {
      setStartError("يرجى إدخال رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01)");
      return;
    }

    if (parentPhone.trim() && !normalizeEgyptianPhone(parentPhone)) {
      setStartError("رقم واتساب ولي الأمر غير صحيح (يجب أن يبدأ بـ 01)");
      return;
    }

    setIsChecking(true);
    try {
      const res = await fetch("/api/quiz-public/check-eligibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quizId: quiz.id, phone: normalized }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "تعذر التحقق من الأهلية");
      }

      if (!data.allowed) {
        setStartError(
          `لقد استنفدت الحد الأقصى للمحاولات (${data.maxAttempts}) لهذا الرقم.`,
        );
        return;
      }

      const prevDraftPhone = normalizeEgyptianPhone(draftPhoneRef.current || "");
      const isDifferentParticipant = Boolean(
        prevDraftPhone && prevDraftPhone !== normalized,
      );

      if (isDifferentParticipant) {
        try {
          localStorage.removeItem(draftKey);
        } catch {
          // Ignore
        }
        setAnswers({});
        setFlaggedQuestions([]);
        setSectionQuestionOrder({});
        setQuestionOptionOrder({});
      }

      // Initialize shuffle orders once if not restored from draft (or when participant changes)
      if (
        quiz.shuffleQuestions &&
        (isDifferentParticipant || Object.keys(sectionQuestionOrder).length === 0)
      ) {
        const nextSecOrder: Record<string, string[]> = {};
        (quiz.sections || []).forEach((sec, sIdx) => {
          const secKey = sec.id || `sec-${sIdx}`;
          const ids = (sec.questions || [])
            .map((q) => q.id || "")
            .filter(Boolean);
          nextSecOrder[secKey] = shuffleArray(ids);
        });
        setSectionQuestionOrder(nextSecOrder);
      }

      if (
        quiz.shuffleOptions &&
        (isDifferentParticipant || Object.keys(questionOptionOrder).length === 0)
      ) {
        const nextOptOrder: Record<string, string[]> = {};
        (quiz.sections || []).forEach((sec) => {
          (sec.questions || []).forEach((q) => {
            if (q.id && Array.isArray(q.options)) {
              nextOptOrder[q.id] = shuffleArray(q.options.map((o) => o.id));
            }
          });
        });
        setQuestionOptionOrder(nextOptOrder);
      }

      draftPhoneRef.current = normalized;
      autoSubmittedRef.current = false;
      setPhone(normalized);
      if (isDifferentParticipant || !Object.keys(answers).length) {
        setStartedAt(new Date().toISOString());
      }
      setPhase("taking");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setStartError(err instanceof Error ? err.message : "حدث خطأ");
    } finally {
      setIsChecking(false);
    }
  };

  const handlePhoneBlur = async () => {
    const normalized = normalizeEgyptianPhone(phone);
    if (!normalized) return;
    try {
      const res = await fetch("/api/quiz-public/check-eligibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quizId: quiz.id, phone: normalized }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.participant && !name.trim()) {
        setName(data.participant.name || "");
      }
    } catch {
      // Silent prefill helper
    }
  };

  const setSingleOption = (questionId: string, optionId: string) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        selectedOptions: [optionId],
        textAnswer: prev[questionId]?.textAnswer ?? "",
      },
    }));
  };

  const toggleMultiOption = (
    questionId: string,
    optionId: string,
    maxSelections: number,
  ) => {
    setAnswers((prev) => {
      const current = prev[questionId]?.selectedOptions ?? [];
      const exists = current.includes(optionId);
      let next: string[];
      if (exists) {
        next = current.filter((id) => id !== optionId);
      } else if (current.length < maxSelections) {
        next = [...current, optionId];
      } else {
        return prev;
      }
      return {
        ...prev,
        [questionId]: {
          selectedOptions: next,
          textAnswer: prev[questionId]?.textAnswer ?? "",
        },
      };
    });
  };

  const setTextResponse = (questionId: string, text: string) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        selectedOptions: prev[questionId]?.selectedOptions ?? [],
        textAnswer: text,
      },
    }));
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  // Track active section while scrolling
  useEffect(() => {
    if (phase !== "taking" || orderedSections.length === 0) return;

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
  }, [phase, orderedSections.length]);

  const scrollToSection = (idx: number) => {
    setActiveSectionIdx(idx);
    const el = document.getElementById(`quiz-section-${idx}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const getSectionAnsweredCount = (sec: QuizSectionDTO) => {
    return sec.questions.filter((q) => {
      if (!q.id) return false;
      const ans = answers[q.id];
      if (!ans) return false;
      if (q.type === "SINGLE_CHOICE" || q.type === "MULTIPLE_CHOICE") {
        return ans.selectedOptions.length > 0;
      }
      return ans.textAnswer.trim().length > 0;
    }).length;
  };

  const toggleFlag = (qId: string) => {
    setFlaggedQuestions((prev) =>
      prev.includes(qId) ? prev.filter((id) => id !== qId) : [...prev, qId],
    );
  };

  const scrollToQuestion = (qId: string) => {
    setShowMobileFlagsModal(false);
    setShowConfirmSubmit(false);
    const el = document.getElementById(`quiz-question-${qId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const flaggedItems = useMemo(() => {
    const flagSet = new Set(flaggedQuestions);
    const items: Array<{
      qId: string;
      qNum: number;
      sectionTitle: string;
      prompt: string;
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
            prompt: q.prompt,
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

  if (phase === "result" && result) {
    return <QuizResultCard result={result} studentPhone={phone} />;
  }

  if (phase === "start") {
    return (
      <div className="min-h-screen bg-gray-50 px-4 py-6 sm:py-12">
        <div className="max-w-lg mx-auto space-y-5">
          <div className="flex items-center justify-between">
            <Link
              href="/quizzes"
              className="text-sm font-bold text-gray-600 hover:text-[#1B9AAA]"
            >
              ← العودة للاختبارات
            </Link>
            <Link
              href="/quizzes/results"
              className="text-sm font-bold text-[#1B9AAA] hover:underline"
            >
              نتائجي السابقة
            </Link>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 space-y-6">
            <div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#1B9AAA]/10 text-[#1B9AAA]">
                اختبار تفاعلي
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-3">
                {quiz.title}
              </h1>
              {quiz.description && (
                <p className="text-sm sm:text-base text-gray-600 mt-2">
                  {quiz.description}
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100">
                <div className="text-xs text-gray-500">الأسئلة</div>
                <div className="font-bold text-gray-900 text-base">
                  {allQuestions.length}
                </div>
              </div>
              <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100">
                <div className="text-xs text-gray-500">الدرجة</div>
                <div className="font-bold text-[#1B9AAA] text-base">
                  {quiz.totalPoints}
                </div>
              </div>
              <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100">
                <div className="text-xs text-gray-500">الوقت</div>
                <div className="font-bold text-gray-900 text-base">
                  {quiz.duration ? `${quiz.duration} د` : "مفتوح"}
                </div>
              </div>
            </div>

            <form onSubmit={handleStartQuiz} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1.5">
                  رقم موبايل الطالب *
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onBlur={handlePhoneBlur}
                  placeholder="01012345678"
                  className="w-full px-4 py-3.5 text-base border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none text-left"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  ستستخدم هذا الرقم لاحقاً للاستعلام عن درجتك وتطور مستواك
                </p>
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1.5">
                  الاسم الكامل (يفضل ثلاثي) *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="اكتب اسمك هنا..."
                  className="w-full px-4 py-3.5 text-base border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1.5">
                  رقم واتساب ولي الأمر (اختياري)
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  placeholder="01098765432"
                  className="w-full px-4 py-3.5 text-base border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none text-left"
                />
              </div>

              {startError && (
                <div className="p-3.5 rounded-xl bg-[#EF476F]/10 border border-[#EF476F]/30 text-[#EF476F] text-sm font-semibold flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 flex-shrink-0" />
                  <span>{startError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isChecking}
                className="w-full py-4 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-2xl font-bold text-base shadow-lg hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isChecking ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <span>ابدأ الاختبار الآن</span>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // Exam Taking Phase (Mobile-First)
  let runningQuestionNumber = 0;

  return (
    <div className="min-h-screen bg-gray-50 pb-28">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-gray-200 shadow-sm">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-gray-900 truncate">
              {quiz.title}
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
                className="lg:hidden px-2.5 py-1.5 rounded-xl bg-[#FFC43D]/25 border border-[#FFC43D] text-amber-900 text-xs font-extrabold flex items-center gap-1 whitespace-nowrap"
                title="الأسئلة المُعلّمة للمراجعة"
              >
                <Flag className="w-3.5 h-3.5 fill-amber-500 text-amber-600" />
                <span>{flaggedItems.length}</span>
              </button>
            )}
            {remainingSeconds !== null && (
              <div
                className={`px-3 py-1.5 rounded-xl text-sm font-extrabold flex items-center gap-1.5 whitespace-nowrap ${
                  remainingSeconds <= 60
                    ? "bg-[#EF476F]/15 text-[#EF476F] animate-pulse"
                    : remainingSeconds <= 300
                      ? "bg-[#FFC43D]/20 text-amber-800"
                      : "bg-[#1B9AAA]/10 text-[#1B9AAA]"
                }`}
              >
                <Clock className="w-4 h-4" />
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
          <div className="lg:hidden border-t border-gray-100 bg-gray-50/90 px-4 py-2 overflow-x-auto">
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
              onClick={submitAttempt}
              className="px-4 py-2 bg-[#EF476F] text-white rounded-xl text-xs font-bold whitespace-nowrap"
            >
              إعادة الإرسال
            </button>
          </div>
        </div>
      )}

      {/* Main Exam Layout: Sticky Outline (Desktop) + Cohesive Section Boxes */}
      <div className="max-w-6xl mx-auto px-4 py-5 lg:flex lg:items-start lg:gap-6">
        {/* Desktop Sticky Section Outline (Right Side in RTL) */}
        {orderedSections.length > 0 && (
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
                            isDone ? "text-[#06D6A0] font-bold" : "text-gray-400"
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
                          <span dir="auto">{item.prompt}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFlag(item.qId)}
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
                {/* Section Header Band */}
                <div className="bg-gradient-to-l from-[#1B9AAA]/10 via-[#06D6A0]/5 to-white border-b border-[#1B9AAA]/15 px-4 sm:px-6 py-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-2.5 py-1 rounded-lg bg-[#1B9AAA] text-white text-xs font-extrabold flex-shrink-0">
                        القسم {sIdx + 1}
                      </span>
                      {sec.title && (
                        <h2
                          dir="auto"
                          className="text-base sm:text-lg font-extrabold text-gray-900"
                        >
                          {sec.title}
                        </h2>
                      )}
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white border border-gray-200 text-gray-600">
                      {secAnswered} / {sec.questions.length} مجاب
                    </span>
                  </div>
                  {sec.description && (
                    <p dir="auto" className="text-sm text-gray-600">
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
                          dir="auto"
                          className="p-3.5 sm:p-4 rounded-xl bg-gray-50 border border-gray-200 text-sm sm:text-base leading-relaxed text-gray-800 whitespace-pre-wrap"
                        >
                          {sec.passageText}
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

                  {sec.questions.map((q) => {
                    runningQuestionNumber += 1;
                    const qNum = runningQuestionNumber;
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

              return (
                <div
                  key={qId}
                  id={`quiz-question-${qId}`}
                  className={`bg-white rounded-2xl p-4 sm:p-6 shadow-sm space-y-4 scroll-mt-32 transition-all ${
                    isFlagged
                      ? "border-2 border-[#FFC43D] ring-2 ring-[#FFC43D]/20"
                      : "border border-gray-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-gray-900 text-base leading-relaxed">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#1B9AAA]/10 text-[#1B9AAA] text-xs font-extrabold ml-2">
                        {qNum}
                      </span>
                      <span dir="auto">{q.prompt}</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleFlag(qId)}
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
                            isFlagged ? "fill-amber-500 text-amber-600" : ""
                          }`}
                        />
                        <span className="hidden sm:inline">
                          {isFlagged ? "مُعلّم" : "مراجعة"}
                        </span>
                      </button>
                      <span className="text-xs font-bold text-gray-500 bg-gray-100 px-2.5 py-1 rounded-full whitespace-nowrap">
                        {q.points} درجة
                      </span>
                    </div>
                  </div>

                  {q.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setZoomImage(q.imageUrl!)}
                      className="block text-right"
                    >
                      <img
                        src={q.imageUrl}
                        alt={`صورة السؤال ${qNum}`}
                        className="max-h-64 rounded-xl border border-gray-200 object-contain"
                      />
                      <span className="mt-1 inline-flex items-center gap-1 text-xs text-[#1B9AAA] font-semibold">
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
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setSingleOption(qId, opt.id)}
                            className={`w-full min-h-[52px] px-4 py-3 rounded-xl border-2 text-right flex items-center gap-3 transition-all active:scale-[0.99] ${
                              selected
                                ? "border-[#1B9AAA] bg-[#1B9AAA]/10 text-gray-900 font-bold"
                                : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                            }`}
                          >
                            <span
                              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                                selected
                                  ? "border-[#1B9AAA] bg-[#1B9AAA]"
                                  : "border-gray-300"
                              }`}
                            >
                              {selected && (
                                <span className="w-2 h-2 rounded-full bg-white" />
                              )}
                            </span>
                            <span dir="auto" className="flex-1 text-base">
                              {opt.text}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {q.type === "MULTIPLE_CHOICE" && (
                    <div className="space-y-2.5">
                      <div className="text-xs font-bold text-[#1B9AAA] bg-[#1B9AAA]/10 px-3 py-1.5 rounded-lg inline-block">
                        {maxSel === 2
                          ? `اختر إجابتين — تم اختيار ${currentAns.selectedOptions.length} من 2`
                          : maxSel === 1
                            ? `اختر إجابة واحدة — تم اختيار ${currentAns.selectedOptions.length} من 1`
                            : `اختر ${maxSel} إجابات — تم اختيار ${currentAns.selectedOptions.length} من ${maxSel}`}
                      </div>
                      {q.options.map((opt) => {
                        const selected = currentAns.selectedOptions.includes(
                          opt.id,
                        );
                        const disabled =
                          !selected &&
                          currentAns.selectedOptions.length >= maxSel;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={disabled}
                            onClick={() =>
                              toggleMultiOption(qId, opt.id, maxSel)
                            }
                            className={`w-full min-h-[52px] px-4 py-3 rounded-xl border-2 text-right flex items-center gap-3 transition-all ${
                              selected
                                ? "border-[#1B9AAA] bg-[#1B9AAA]/10 text-gray-900 font-bold"
                                : disabled
                                  ? "border-gray-100 bg-gray-50 text-gray-400 cursor-not-allowed"
                                  : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                            }`}
                          >
                            <span
                              className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 ${
                                selected
                                  ? "border-[#1B9AAA] bg-[#1B9AAA] text-white"
                                  : "border-gray-300"
                              }`}
                            >
                              {selected && <Check className="w-3.5 h-3.5" />}
                            </span>
                            <span dir="auto" className="flex-1 text-base">
                              {opt.text}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {q.type === "SHORT_ANSWER" && (
                    <input
                      type="text"
                      dir="auto"
                      value={currentAns.textAnswer}
                      onChange={(e) => setTextResponse(qId, e.target.value)}
                      placeholder="اكتب إجابتك القصيرة هنا..."
                      className="w-full px-4 py-3.5 text-base border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                    />
                  )}

                  {q.type === "ESSAY" && (
                    <textarea
                      dir="auto"
                      rows={5}
                      value={currentAns.textAnswer}
                      onChange={(e) => setTextResponse(qId, e.target.value)}
                      placeholder="اكتب إجابتك المقالية هنا..."
                      className="w-full p-4 text-base border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
                    />
                  )}
                </div>
              );
            })}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {/* Thumb-Zone Sticky Bottom Bar */}
      <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-gray-200 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="text-xs sm:text-sm font-semibold text-gray-600">
            تم حل <strong className="text-[#1B9AAA]">{answeredCount}</strong> /{" "}
            {allQuestions.length}
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => setShowConfirmSubmit(true)}
            className="px-6 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold text-sm sm:text-base shadow-lg flex items-center gap-2 disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span>تسليم الاختبار</span>
          </button>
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
              تأكيد تسليم الاختبار
            </h3>
            {answeredCount < allQuestions.length ? (
              <p className="text-sm text-amber-800 bg-amber-50 p-3 rounded-xl border border-amber-200">
                تنبيه: لم تجب عن{" "}
                <strong>{allQuestions.length - answeredCount}</strong> سؤال بعد.
                {unansweredRequired.length === 0 && " هل تريد التسليم على أي حال؟"}
              </p>
            ) : (
              <p className="text-sm text-gray-600">
                أجبت عن جميع الأسئلة ({allQuestions.length}). هل أنت جاهز لتسليم
                الاختبار؟
              </p>
            )}
            {unansweredRequired.length > 0 && (
              <div className="p-3 rounded-xl bg-[#EF476F]/10 border border-[#EF476F]/30 space-y-2">
                <div className="text-xs font-bold text-[#EF476F] flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>
                    يجب الإجابة عن جميع الأسئلة المطلوبة قبل التسليم ({unansweredRequired.length}):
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
                    لديك {flaggedItems.length} سؤال مُعلّم للمراجعة (اضغط للعودة):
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
                  (unansweredRequired.length > 0 &&
                    (remainingSeconds === null || remainingSeconds > 0))
                }
                onClick={submitAttempt}
                className="flex-1 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                تأكيد التسليم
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
                      {item.prompt}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFlag(item.qId)}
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
                <p
                  dir="auto"
                  className="text-base sm:text-lg leading-loose text-gray-800 whitespace-pre-wrap"
                >
                  {expandedPassage.passageText}
                </p>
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
