"use client";

import ConfirmDeleteDialog from "@/components/admin/participants/ConfirmDeleteDialog";
import { formatEgyptDate } from "@/lib/dateUtils";
import { buildResultWhatsAppUrl } from "@/lib/phoneUtils";
import {
  formatScoreValue,
  getNameInitial,
  getScoreTier,
} from "@/lib/quizDisplay";
import showToast from "@/lib/toast";
import {
  BarChart3,
  ClipboardList,
  Clock,
  Loader2,
  MessageCircle,
  Phone,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

interface ParticipantDetailModalProps {
  participantId: string;
  onClose: () => void;
  onMutated: () => void;
  onDeleted: () => void;
}

interface ParticipantAttemptItem {
  id: string;
  attemptNumber: number;
  submittedAt: string;
  totalScore: number;
  maxScore: number;
  percentage: number;
  gradingStatus: string;
  quiz: {
    id: string;
    title: string;
    categoryType: string;
  };
}

interface ParticipantDetail {
  id: string;
  name: string;
  phone: string;
  parentPhone: string | null;
  grade: { id: string; name: string } | null;
  attempts: ParticipantAttemptItem[];
}

export default function ParticipantDetailModal({
  participantId,
  onClose,
  onMutated,
  onDeleted,
}: ParticipantDetailModalProps) {
  const [data, setData] = useState<ParticipantDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [attemptToDelete, setAttemptToDelete] =
    useState<ParticipantAttemptItem | null>(null);
  const [isDeletingAttempt, setIsDeletingAttempt] = useState(false);
  const [showDeleteProfileConfirm, setShowDeleteProfileConfirm] =
    useState(false);
  const [isDeletingProfile, setIsDeletingProfile] = useState(false);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const res = await fetch(`/api/participants/${participantId}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("تعذر جلب ملف الطالب");
        const json = await res.json();
        if (!controller.signal.aborted) {
          setData(json);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        showToast.error(err instanceof Error ? err.message : "حدث خطأ");
        onCloseRef.current();
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };
    void load();
    return () => controller.abort();
  }, [participantId]);

  const stats = useMemo(() => {
    if (!data) {
      return { uniqueQuizzes: 0, totalAttempts: 0, avgPercent: 0 };
    }
    const uniqueQuizIds = new Set(data.attempts.map((a) => a.quiz.id));
    const graded = data.attempts.filter(
      (a) => a.gradingStatus !== "PENDING_REVIEW",
    );
    const source = graded.length > 0 ? graded : data.attempts;
    const bestByQuiz = new Map<string, number>();
    for (const att of source) {
      const prev = bestByQuiz.get(att.quiz.id);
      if (prev === undefined || att.percentage > prev) {
        bestByQuiz.set(att.quiz.id, att.percentage);
      }
    }
    const vals = Array.from(bestByQuiz.values());
    const avgPercent =
      vals.length > 0
        ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length)
        : 0;
    return {
      uniqueQuizzes: uniqueQuizIds.size,
      totalAttempts: data.attempts.length,
      avgPercent,
    };
  }, [data]);

  const handleConfirmDeleteAttempt = async () => {
    if (!attemptToDelete || isDeletingAttempt) return;
    setIsDeletingAttempt(true);
    try {
      const res = await fetch(`/api/quizzes/attempts/${attemptToDelete.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "تعذر حذف المحاولة");
      }

      setData((prev) =>
        prev
          ? {
              ...prev,
              attempts: prev.attempts.filter(
                (a) => a.id !== attemptToDelete.id,
              ),
            }
          : prev,
      );
      setAttemptToDelete(null);
      showToast.success("تم حذف المحاولة بنجاح");
      onMutated();
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "حدث خطأ أثناء حذف المحاولة",
      );
    } finally {
      setIsDeletingAttempt(false);
    }
  };

  const handleConfirmDeleteProfile = async () => {
    if (!data || isDeletingProfile) return;
    setIsDeletingProfile(true);
    try {
      const res = await fetch(`/api/participants/${data.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "تعذر حذف ملف الطالب");
      }

      showToast.success("تم حذف ملف الطالب وجميع محاولاته بنجاح");
      setShowDeleteProfileConfirm(false);
      onDeleted();
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "حدث خطأ أثناء حذف ملف الطالب",
      );
    } finally {
      setIsDeletingProfile(false);
    }
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const headerTier = getScoreTier(stats.avgPercent);

  return (
    <>
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center sm:p-4"
        onClick={onClose}
      >
        <div
          className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-gray-100"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Brand-Aligned Header */}
          <div className="bg-gradient-to-l from-[#1B9AAA]/10 via-white to-[#06D6A0]/10 p-5 border-b border-gray-100 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center font-extrabold text-lg flex-shrink-0 ${
                    data
                      ? headerTier.avatarClass
                      : "bg-[#1B9AAA]/12 text-[#1B9AAA]"
                  }`}
                >
                  {data ? getNameInitial(data.name) : "ط"}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg sm:text-xl font-extrabold text-[#1A1A1A] truncate">
                      {data ? data.name : "ملف الطالب"}
                    </h2>
                    {data?.grade && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#1B9AAA]/12 text-[#1B9AAA]">
                        {data.grade.name}
                      </span>
                    )}
                  </div>
                  {data && (
                    <div className="flex flex-wrap items-center gap-2.5 mt-1 text-xs font-semibold text-gray-600">
                      <span
                        dir="ltr"
                        className="inline-flex items-center gap-1"
                      >
                        <Phone className="w-3.5 h-3.5 text-[#1B9AAA]" />
                        {data.phone}
                      </span>
                      {data.parentPhone && (
                        <span
                          dir="ltr"
                          className="inline-flex items-center gap-1 text-gray-500"
                        >
                          <span>• ولي الأمر:</span>
                          {data.parentPhone}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-2 text-gray-400 hover:text-gray-700 rounded-xl hover:bg-white/80 transition-colors flex-shrink-0"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mini Stats + Delete Profile CTA */}
            {data && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-200/60">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="px-3 py-1.5 rounded-xl bg-white border border-gray-100 text-[#1A1A1A]">
                    <span className="text-[#1B9AAA] font-extrabold">
                      {stats.uniqueQuizzes}
                    </span>{" "}
                    اختبار
                  </span>
                  <span className="px-3 py-1.5 rounded-xl bg-white border border-gray-100 text-[#1A1A1A]">
                    <span className="text-[#1B9AAA] font-extrabold">
                      {stats.totalAttempts}
                    </span>{" "}
                    محاولة
                  </span>
                  {stats.totalAttempts > 0 && (
                    <span
                      className={`px-3 py-1.5 rounded-xl border font-extrabold ${headerTier.badgeClass}`}
                    >
                      المتوسط: {stats.avgPercent}% ({headerTier.label})
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowDeleteProfileConfirm(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EF476F]/12 text-[#EF476F] hover:bg-[#EF476F] hover:text-white text-xs font-extrabold transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف ملف الطالب</span>
                </button>
              </div>
            )}
          </div>

          {/* Attempts Body */}
          <div className="p-5 overflow-y-auto modal-scroll space-y-3 flex-1 min-h-0 bg-gray-50/40">
            {isLoading || !data ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-[#1B9AAA]" />
              </div>
            ) : data.attempts.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <ClipboardList className="w-10 h-10 text-gray-300 mx-auto" />
                <p className="text-sm font-bold text-gray-500">
                  لا توجد محاولات مسجلة لهذا الطالب
                </p>
              </div>
            ) : (
              data.attempts.map((att) => {
                const tier = getScoreTier(att.percentage, att.gradingStatus);
                const targetPhone = data.parentPhone || data.phone;
                const waUrl = buildResultWhatsAppUrl({
                  phone: targetPhone,
                  studentName: data.name,
                  quizTitle: att.quiz.title,
                  totalScore: att.totalScore,
                  maxScore: att.maxScore,
                  percentage: att.percentage,
                  gradingStatus: att.gradingStatus,
                  resultsUrl: origin
                    ? `${origin}/quizzes/results?phone=${data.phone}`
                    : undefined,
                });

                return (
                  <div
                    key={att.id}
                    className="p-4 rounded-2xl bg-white border border-gray-100 shadow-sm hover:border-[#1B9AAA]/35 transition-all flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <Link
                        href={`/admin/quizzes/${att.quiz.id}/analytics`}
                        className="font-extrabold text-sm text-[#1A1A1A] hover:text-[#1B9AAA] transition-colors block truncate"
                      >
                        {att.quiz.title}
                      </Link>
                      <div className="text-xs font-semibold text-gray-500 flex items-center gap-2">
                        <span>محاولة #{att.attemptNumber}</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-gray-400" />
                          {formatEgyptDate(att.submittedAt, "d MMM yyyy • h:mm a")}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 flex-shrink-0">
                      {/* Score + Colored Tier */}
                      <div className="flex items-center gap-2">
                        {att.gradingStatus !== "PENDING_REVIEW" && (
                          <span
                            dir="ltr"
                            className={`text-sm font-extrabold tabular-nums ${tier.scoreClass}`}
                          >
                            {formatScoreValue(att.totalScore)} /{" "}
                            {formatScoreValue(att.maxScore)}
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-1 rounded-xl border text-[11px] font-extrabold whitespace-nowrap ${tier.badgeClass}`}
                        >
                          {tier.label}
                        </span>
                      </div>

                      {/* Action Icons */}
                      <div className="flex items-center gap-1 pr-2 border-r border-gray-100">
                        <Link
                          href={`/admin/quizzes/${att.quiz.id}/analytics`}
                          className="p-2 rounded-xl bg-[#1B9AAA]/10 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white transition-colors"
                          title="عرض التحليلات والتصحيح"
                          aria-label={`عرض تفاصيل ${att.quiz.title}`}
                        >
                          <BarChart3 className="w-4 h-4" />
                        </Link>
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-xl bg-[#06D6A0]/15 text-emerald-700 hover:bg-[#06D6A0] hover:text-white transition-colors"
                          title={
                            data.parentPhone
                              ? "إرسال لولي الأمر عبر واتساب"
                              : "إرسال للطالب عبر واتساب"
                          }
                          aria-label="إرسال النتيجة عبر واتساب"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => setAttemptToDelete(att)}
                          className="p-2 rounded-xl bg-[#EF476F]/12 text-[#EF476F] hover:bg-[#EF476F] hover:text-white transition-colors"
                          title="حذف هذه المحاولة"
                          aria-label={`حذف محاولة ${att.quiz.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Confirmation: Delete Single Attempt */}
      {attemptToDelete && data && (
        <ConfirmDeleteDialog
          title="حذف محاولة الطالب؟"
          description="سيتم حذف هذه المحاولة وإجاباتها نهائياً ولا يمكن التراجع، وسيُعاد حساب متوسط الطالب تلقائياً."
          details={[
            { label: "الطالب", value: data.name },
            { label: "الاختبار", value: attemptToDelete.quiz.title },
            {
              label: "الدرجة",
              value:
                attemptToDelete.gradingStatus === "PENDING_REVIEW"
                  ? "بانتظار التصحيح"
                  : `${formatScoreValue(attemptToDelete.totalScore)} / ${formatScoreValue(attemptToDelete.maxScore)}`,
            },
          ]}
          confirmLabel="احذف المحاولة"
          isDeleting={isDeletingAttempt}
          onConfirm={handleConfirmDeleteAttempt}
          onCancel={() => setAttemptToDelete(null)}
        />
      )}

      {/* Confirmation: Delete Entire Student Profile */}
      {showDeleteProfileConfirm && data && (
        <ConfirmDeleteDialog
          title="حذف ملف الطالب بالكامل؟"
          description="سيتم حذف ملف الطالب وجميع محاولاته ودرجاته في كل الاختبارات نهائياً، ولا يمكن التراجع عن هذا الإجراء."
          details={[
            { label: "اسم الطالب", value: data.name },
            { label: "رقم الموبايل", value: data.phone },
            {
              label: "المحاولات المرتبطة",
              value: `${data.attempts.length} محاولة`,
            },
          ]}
          confirmLabel="احذف الملف نهائياً"
          isDeleting={isDeletingProfile}
          onConfirm={handleConfirmDeleteProfile}
          onCancel={() => setShowDeleteProfileConfirm(false)}
        />
      )}
    </>
  );
}
