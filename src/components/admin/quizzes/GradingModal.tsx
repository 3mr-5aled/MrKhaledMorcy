"use client";

import { isQuestionManualGrading } from "@/lib/quizEvaluation";
import showToast from "@/lib/toast";
import type { QuestionType, QuizOption } from "@/types/quiz";
import { CheckCircle2, Loader2, Save, X, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface GradingModalProps {
  attemptId: string;
  onClose: () => void;
  onSaved: () => void;
}

interface AttemptAnswerRow {
  id: string;
  selectedOptions: string[];
  textAnswer: string | null;
  isCorrect: boolean | null;
  pointsAwarded: number;
  maxPoints: number;
  isManuallyGraded: boolean;
  requiresManualGrading?: boolean;
  feedback: string | null;
  question: {
    id: string;
    prompt: string;
    type: QuestionType;
    options: QuizOption[] | null;
    correctAnswers: string[];
  } | null;
  questionSnapshot: {
    prompt?: string;
    type?: QuestionType;
    options?: QuizOption[];
    correctAnswers?: string[];
  } | null;
}

interface AttemptDetailData {
  id: string;
  totalScore: number;
  maxScore: number;
  percentage: number;
  gradingStatus: string;
  teacherFeedback: string | null;
  participant: {
    name: string;
    phone: string;
  };
  answers: AttemptAnswerRow[];
}

export default function GradingModal({
  attemptId,
  onClose,
  onSaved,
}: GradingModalProps) {
  const [attempt, setAttempt] = useState<AttemptDetailData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [teacherFeedback, setTeacherFeedback] = useState("");
  const [grades, setGrades] = useState<
    Record<string, { pointsAwarded: number; feedback: string }>
  >({});
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`/api/quizzes/attempts/${attemptId}`);
        if (!res.ok) throw new Error("تعذر تحميل تفاصيل المحاولة");
        const data: AttemptDetailData = await res.json();
        setAttempt(data);
        setTeacherFeedback(data.teacherFeedback || "");

        const initGrades: Record<
          string,
          { pointsAwarded: number; feedback: string }
        > = {};
        for (const ans of data.answers) {
          initGrades[ans.id] = {
            pointsAwarded: ans.pointsAwarded,
            feedback: ans.feedback || "",
          };
        }
        setGrades(initGrades);
      } catch (err) {
        showToast.error(err instanceof Error ? err.message : "حدث خطأ");
        onCloseRef.current();
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [attemptId]);

  const handleSave = async () => {
    if (!attempt) return;
    setIsSaving(true);
    try {
      const payload = {
        teacherFeedback: teacherFeedback.trim() || null,
        grades: attempt.answers
          .filter((ans) => {
            const qType =
              ans.question?.type ?? ans.questionSnapshot?.type ?? "SINGLE_CHOICE";
            const hasAccepted =
              (ans.question?.correctAnswers?.length ??
                ans.questionSnapshot?.correctAnswers?.length ??
                0) > 0;
            return (
              ans.requiresManualGrading ??
              (isQuestionManualGrading(qType, hasAccepted) ||
                ans.isManuallyGraded)
            );
          })
          .map((ans) => ({
            answerId: ans.id,
            pointsAwarded: grades[ans.id]?.pointsAwarded ?? ans.pointsAwarded,
            feedback: grades[ans.id]?.feedback?.trim() || null,
          })),
      };

      const res = await fetch(`/api/quizzes/attempts/${attemptId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("فشل حفظ التصحيح");

      showToast.success("تم حفظ التصحيح وتحديث درجة الطالب");
      onSaved();
      onClose();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900">
              {attempt ? attempt.participant.name : "جاري التحميل..."}
            </h2>
            {attempt && (
              <p className="text-sm text-gray-500" dir="ltr">
                {attempt.participant.phone} • {attempt.totalScore} /{" "}
                {attempt.maxScore} ({Math.round(attempt.percentage)}%)
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {isLoading || !attempt ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-[#1B9AAA]" />
            </div>
          ) : (
            <>
              {attempt.answers.map((ans, idx) => {
                const prompt =
                  ans.question?.prompt ?? ans.questionSnapshot?.prompt ?? "";
                const qType =
                  ans.question?.type ??
                  ans.questionSnapshot?.type ??
                  "SINGLE_CHOICE";
                const options =
                  ans.question?.options ?? ans.questionSnapshot?.options ?? [];
                const correctAnswers =
                  ans.question?.correctAnswers ??
                  ans.questionSnapshot?.correctAnswers ??
                  [];
                const isManual =
                  ans.requiresManualGrading ??
                  (isQuestionManualGrading(qType, correctAnswers.length > 0) ||
                    ans.isManuallyGraded);

                const currentGrade = grades[ans.id] ?? {
                  pointsAwarded: ans.pointsAwarded,
                  feedback: ans.feedback || "",
                };

                return (
                  <div
                    key={ans.id}
                    className={`rounded-2xl border p-4 space-y-3 ${
                      isManual
                        ? "border-[#1B9AAA]/40 bg-[#1B9AAA]/5"
                        : "border-gray-200 bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-gray-900 text-sm sm:text-base">
                        <span className="text-[#1B9AAA] ml-1.5">
                          س{idx + 1}:
                        </span>
                        <span dir="auto">{prompt}</span>
                      </div>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 whitespace-nowrap">
                        {ans.pointsAwarded} / {ans.maxPoints}
                      </span>
                    </div>

                    {(qType === "SINGLE_CHOICE" || qType === "MULTIPLE_CHOICE") && (
                      <div className="space-y-1.5 text-sm">
                        {options.map((opt) => {
                          const picked = ans.selectedOptions.includes(opt.id);
                          const correct = correctAnswers.includes(opt.id);
                          return (
                            <div
                              key={opt.id}
                              className={`px-3 py-2 rounded-xl border flex items-center justify-between ${
                                correct
                                  ? "bg-[#06D6A0]/10 border-[#06D6A0]"
                                  : picked
                                    ? "bg-[#EF476F]/10 border-[#EF476F]"
                                    : "bg-gray-50 border-gray-200"
                              }`}
                            >
                              <span dir="auto">{opt.text}</span>
                              {picked &&
                                (correct ? (
                                  <CheckCircle2 className="w-4 h-4 text-[#06D6A0]" />
                                ) : (
                                  <XCircle className="w-4 h-4 text-[#EF476F]" />
                                ))}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {(qType === "SHORT_ANSWER" || qType === "ESSAY") && (
                      <div className="p-3 bg-white rounded-xl border border-gray-200 text-sm whitespace-pre-wrap" dir="auto">
                        {ans.textAnswer || (
                          <span className="text-gray-400">لم يجب الطالب</span>
                        )}
                      </div>
                    )}

                    {isManual && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-gray-200/70">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 mb-1">
                            الدرجة (من {ans.maxPoints})
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={ans.maxPoints}
                            step={0.5}
                            value={currentGrade.pointsAwarded}
                            onChange={(e) =>
                              setGrades((prev) => ({
                                ...prev,
                                [ans.id]: {
                                  ...currentGrade,
                                  pointsAwarded: Math.min(
                                    ans.maxPoints,
                                    Math.max(0, Number(e.target.value) || 0),
                                  ),
                                },
                              }))
                            }
                            className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white text-sm font-bold outline-none focus:ring-2 focus:ring-[#1B9AAA]"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-bold text-gray-600 mb-1">
                            ملاحظة على الإجابة (اختياري)
                          </label>
                          <input
                            type="text"
                            value={currentGrade.feedback}
                            onChange={(e) =>
                              setGrades((prev) => ({
                                ...prev,
                                [ans.id]: {
                                  ...currentGrade,
                                  feedback: e.target.value,
                                },
                              }))
                            }
                            placeholder="أحسنت، انتبه لزمن الجملة..."
                            className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white text-sm outline-none focus:ring-2 focus:ring-[#1B9AAA]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="pt-2">
                <label className="block text-sm font-bold text-gray-700 mb-1.5">
                  ملاحظة عامة للطالب على الاختبار (اختياري)
                </label>
                <textarea
                  rows={2}
                  value={teacherFeedback}
                  onChange={(e) => setTeacherFeedback(e.target.value)}
                  placeholder="مجهود ممتاز..."
                  className="w-full p-3 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#1B9AAA]"
                />
              </div>
            </>
          )}
        </div>

        <div className="p-5 border-t border-gray-100 bg-gray-50 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 border border-gray-200 rounded-xl font-semibold text-gray-700 bg-white"
          >
            إغلاق
          </button>
          <button
            type="button"
            disabled={isSaving || isLoading}
            onClick={handleSave}
            className="px-6 py-2.5 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold flex items-center gap-2 disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>حفظ التصحيح</span>
          </button>
        </div>
      </div>
    </div>
  );
}
