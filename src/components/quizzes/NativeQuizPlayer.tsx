"use client";

import QuizResultCard from "@/components/quizzes/QuizResultCard";
import QuizStartScreen from "@/components/quizzes/QuizStartScreen";
import QuizTakingView from "@/components/quizzes/QuizTakingView";
import {
  normalizeEgyptianPhone,
  validateEgyptianPhone,
} from "@/lib/phoneUtils";
import {
  clearQuizDraft,
  loadActiveQuizDraft,
  loadQuizDraftByPhone,
  saveQuizDraft,
  type StoredQuizDraft,
} from "@/lib/quizDraftStorage";
import {
  setSingleOptionAnswer,
  setTextAnswerValue,
  shuffleArray,
  toggleFlaggedQuestionId,
  toggleMultiOptionAnswer,
} from "@/lib/quizInteraction";
import type {
  NativeQuizDTO,
  PublicAttemptResultDTO,
  QuizOption,
  QuizQuestionDTO,
  QuizSectionDTO,
  StoredQuizAnswer,
} from "@/types/quiz";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

interface NativeQuizPlayerProps {
  quiz: NativeQuizDTO;
}

function buildShuffleOrders(quiz: NativeQuizDTO) {
  const sectionOrder: Record<string, string[]> = {};
  if (quiz.shuffleQuestions) {
    (quiz.sections || []).forEach((sec, sIdx) => {
      const secKey = sec.id || `sec-${sIdx}`;
      const ids = (sec.questions || [])
        .map((q) => q.id || "")
        .filter(Boolean);
      sectionOrder[secKey] = shuffleArray(ids);
    });
  }

  const optionOrder: Record<string, string[]> = {};
  if (quiz.shuffleOptions) {
    (quiz.sections || []).forEach((sec) => {
      (sec.questions || []).forEach((q) => {
        if (q.id && Array.isArray(q.options)) {
          optionOrder[q.id] = shuffleArray(q.options.map((o) => o.id));
        }
      });
    });
  }

  return { sectionOrder, optionOrder };
}

export default function NativeQuizPlayer({ quiz }: NativeQuizPlayerProps) {
  // Synchronously read any active in-progress draft once on mount (zero flash on refresh/reconnect)
  const [initialDraft] = useState<StoredQuizDraft | null>(() =>
    loadActiveQuizDraft(quiz.id, quiz.duration),
  );

  const [phase, setPhase] = useState<"start" | "taking" | "result">(() =>
    initialDraft?.inProgress && initialDraft.name.trim().length >= 2
      ? "taking"
      : "start",
  );
  const [name, setName] = useState(() => initialDraft?.name ?? "");
  const [phone, setPhone] = useState(() => initialDraft?.phone ?? "");
  const [parentPhone, setParentPhone] = useState(
    () => initialDraft?.parentPhone ?? "",
  );
  const [startError, setStartError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const [startedAt, setStartedAt] = useState<string>(
    () => initialDraft?.startedAt ?? new Date().toISOString(),
  );
  const [answers, setAnswers] = useState<Record<string, StoredQuizAnswer>>(
    () => initialDraft?.answers ?? {},
  );
  const [flaggedQuestions, setFlaggedQuestions] = useState<string[]>(
    () => initialDraft?.flaggedQuestions ?? [],
  );
  const [sectionQuestionOrder, setSectionQuestionOrder] = useState<
    Record<string, string[]>
  >(() => initialDraft?.sectionOrder ?? {});
  const [questionOptionOrder, setQuestionOptionOrder] = useState<
    Record<string, string[]>
  >(() => initialDraft?.optionOrder ?? {});

  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(() =>
    quiz.duration
      ? (initialDraft?.remainingSeconds ?? quiz.duration * 60)
      : null,
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<PublicAttemptResultDTO | null>(null);

  const autoSubmittedRef = useRef(false);
  const submittingRef = useRef(false);

  // Track browser online/offline transitions so timer pauses cleanly when disconnected
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Build snapshot payload and persist on every answer/timer/flag change while taking
  const latestDraftRef = useRef<Omit<
    StoredQuizDraft,
    "version" | "savedAt"
  > | null>(null);

  useEffect(() => {
    if (phase !== "taking" || !phone) {
      latestDraftRef.current = null;
      return;
    }

    const snapshot: Omit<StoredQuizDraft, "version" | "savedAt"> = {
      inProgress: true,
      startedAt,
      remainingSeconds,
      name,
      phone,
      parentPhone,
      answers,
      flaggedQuestions,
      sectionOrder: sectionQuestionOrder,
      optionOrder: questionOptionOrder,
    };
    latestDraftRef.current = snapshot;
    saveQuizDraft(quiz.id, snapshot);
  }, [
    phase,
    quiz.id,
    startedAt,
    remainingSeconds,
    name,
    phone,
    parentPhone,
    answers,
    flaggedQuestions,
    sectionQuestionOrder,
    questionOptionOrder,
  ]);

  // Flush latest draft synchronously if the tab is refreshed, hidden, or closed abruptly
  useEffect(() => {
    const flush = () => {
      if (latestDraftRef.current) {
        saveQuizDraft(quiz.id, latestDraftRef.current);
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [quiz.id]);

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

  const submitAttempt = useCallback(async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    autoSubmittedRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);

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
        if (res.status === 409) {
          clearQuizDraft(quiz.id, phone);
        }
        throw new Error(data.error || "تعذر تسليم الاختبار، حاول مرة أخرى");
      }

      clearQuizDraft(quiz.id, phone);
      setResult(data);
      setPhase("result");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      if (remainingSeconds === null || remainingSeconds > 0) {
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
    name,
    phone,
    parentPhone,
    startedAt,
    allQuestions,
    answers,
    remainingSeconds,
  ]);

  // Countdown timer: ticks 1s at a time ONLY while online and taking; pauses cleanly when offline
  useEffect(() => {
    if (phase !== "taking" || !quiz.duration || !isOnline) return;

    const interval = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev === null) return null;
        return Math.max(0, prev - 1);
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [phase, quiz.duration, isOnline]);

  // Auto-submit once remainingSeconds reaches 0 (and wait for online connectivity if disconnected)
  useEffect(() => {
    if (
      phase === "taking" &&
      quiz.duration &&
      isOnline &&
      remainingSeconds === 0 &&
      !autoSubmittedRef.current
    ) {
      autoSubmittedRef.current = true;
      submitAttempt();
    }
  }, [phase, quiz.duration, isOnline, remainingSeconds, submitAttempt]);

  const handleStartQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setStartError(null);

    if (name.trim().length < 2) {
      setStartError("يرجى كتابة اسمك بالكامل");
      return;
    }

    const phoneCheck = validateEgyptianPhone(phone, "رقم موبايل الطالب");
    if (!phoneCheck.ok) {
      setStartError(phoneCheck.error);
      return;
    }
    const normalized = phoneCheck.normalized;

    if (parentPhone.trim()) {
      const parentCheck = validateEgyptianPhone(
        parentPhone,
        "رقم واتساب ولي الأمر",
      );
      if (!parentCheck.ok) {
        setStartError(parentCheck.error);
        return;
      }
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
        clearQuizDraft(quiz.id, normalized);
        setStartError(
          `لقد استنفدت الحد الأقصى للمحاولات (${data.maxAttempts}) لهذا الرقم.`,
        );
        return;
      }

      // Check if this specific student already has an in-progress draft on this device
      const existingDraft = loadQuizDraftByPhone(
        quiz.id,
        normalized,
        quiz.duration,
      );

      if (existingDraft) {
        setAnswers(existingDraft.answers);
        setFlaggedQuestions(existingDraft.flaggedQuestions);
        setSectionQuestionOrder(existingDraft.sectionOrder);
        setQuestionOptionOrder(existingDraft.optionOrder);
        setStartedAt(existingDraft.startedAt);
        setRemainingSeconds(
          quiz.duration
            ? (existingDraft.remainingSeconds ?? quiz.duration * 60)
            : null,
        );
      } else {
        const { sectionOrder, optionOrder } = buildShuffleOrders(quiz);
        const nowIso = new Date().toISOString();
        const fullSeconds = quiz.duration ? quiz.duration * 60 : null;

        setAnswers({});
        setFlaggedQuestions([]);
        setSectionQuestionOrder(sectionOrder);
        setQuestionOptionOrder(optionOrder);
        setStartedAt(nowIso);
        setRemainingSeconds(fullSeconds);

        // Immediately persist initial draft so even an instant refresh keeps the exact timer
        saveQuizDraft(quiz.id, {
          inProgress: true,
          startedAt: nowIso,
          remainingSeconds: fullSeconds,
          name: name.trim(),
          phone: normalized,
          parentPhone: parentPhone.trim(),
          answers: {},
          flaggedQuestions: [],
          sectionOrder,
          optionOrder,
        });
      }

      autoSubmittedRef.current = false;
      setPhone(normalized);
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

  if (phase === "result" && result) {
    return <QuizResultCard result={result} studentPhone={phone} />;
  }

  if (phase === "start") {
    return (
      <QuizStartScreen
        quiz={quiz}
        questionCount={allQuestions.length}
        name={name}
        phone={phone}
        parentPhone={parentPhone}
        startError={startError}
        isChecking={isChecking}
        onNameChange={setName}
        onPhoneChange={setPhone}
        onPhoneBlur={handlePhoneBlur}
        onParentPhoneChange={setParentPhone}
        onSubmit={handleStartQuiz}
      />
    );
  }

  return (
    <QuizTakingView
      quiz={quiz}
      orderedSections={orderedSections}
      allQuestions={allQuestions}
      answers={answers}
      flaggedQuestions={flaggedQuestions}
      remainingSeconds={remainingSeconds}
      isSubmitting={isSubmitting}
      submitError={submitError}
      isOffline={!isOnline}
      onSingleOption={setSingleOption}
      onToggleMultiOption={toggleMultiOption}
      onTextResponse={setTextResponse}
      onToggleFlag={toggleFlag}
      onSubmit={submitAttempt}
    />
  );
}
