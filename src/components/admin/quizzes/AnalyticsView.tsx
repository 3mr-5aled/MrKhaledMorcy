"use client";

import QuickActionsDropdown, {
  type QuickActionItem,
} from "@/components/admin/QuickActionsDropdown";
import GradingModal from "@/components/admin/quizzes/GradingModal";
import RichTextDisplay from "@/components/quizzes/RichTextDisplay";
import { useQuizAnalytics } from "@/hooks/useQuizAnalytics";
import { formatEgyptDate, getTimeRemaining } from "@/lib/dateUtils";
import { buildResultWhatsAppUrl } from "@/lib/phoneUtils";
import showToast from "@/lib/toast";
import type { ResultVisibility } from "@/types/quiz";
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Globe,
  Loader2,
  MessageCircle,
  Pencil,
  RefreshCw,
  Trash2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

interface AnalyticsViewProps {
  quizId: string;
  initialTab?: string;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  AUTO_GRADED: {
    label: "مصحح تلقائياً",
    cls: "bg-[#06D6A0]/15 text-emerald-800",
  },
  PENDING_REVIEW: {
    label: "بانتظار تصحيح المقالي",
    cls: "bg-[#FFC43D]/20 text-amber-800",
  },
  GRADED: {
    label: "مكتمل التصحيح",
    cls: "bg-[#1B9AAA]/15 text-[#1B9AAA]",
  },
};

export default function AnalyticsView({
  quizId,
  initialTab,
}: AnalyticsViewProps) {
  const {
    quiz,
    summary,
    questionStats,
    filteredAttempts,
    pendingQueue,
    isLoading,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    activeAttemptId,
    setActiveAttemptId,
    isRegrading,
    fetchAnalytics,
    updateVisibility,
    handleTogglePublish,
    handleRegrade,
    handleDeleteAttempt,
  } = useQuizAnalytics(quizId);

  const [tab, setTab] = useState<"attempts" | "grading" | "questions">(
    initialTab === "grading" ? "grading" : "attempts",
  );
  const [copiedLink, setCopiedLink] = useState(false);

  if (isLoading || !quiz || !summary) {
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#1B9AAA]" />
      </div>
    );
  }

  const origin =
    typeof window !== "undefined" ? window.location.origin : "";

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/quizzes/${quizId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      showToast.success("تم نسخ رابط الاختبار بنجاح!");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast.error("فشل نسخ الرابط");
    }
  };

  const renderQuizStatusBadge = () => {
    if (quiz.status === "PUBLISHED") {
      return quiz.isVisible ? (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#06D6A0]/15 text-emerald-800">
          منشور
        </span>
      ) : (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-700">
          منشور (مخفي)
        </span>
      );
    }
    if (quiz.status === "SCHEDULED") {
      const remaining = quiz.publishAt
        ? getTimeRemaining(new Date(quiz.publishAt))
        : "";
      return (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFC43D]/20 text-amber-800">
          مجدول{remaining ? ` (${remaining})` : ""}
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-600">
        مسودة (غير منشور)
      </span>
    );
  };

  const mobileQuickItems: QuickActionItem[] = [
    ...(quiz.status !== "PUBLISHED" || !quiz.isVisible
      ? [
          {
            key: "publish",
            label: "نشر الآن",
            icon: <Globe className="w-4 h-4" />,
            onClick: handleTogglePublish,
            tone: "success" as const,
          },
        ]
      : [
          {
            key: "unpublish",
            label: "إيقاف النشر (تحويل لمسودة)",
            icon: <EyeOff className="w-4 h-4" />,
            onClick: handleTogglePublish,
          },
        ]),
    {
      key: "copy",
      label: copiedLink ? "تم نسخ الرابط ✓" : "نسخ رابط الاختبار",
      icon: copiedLink ? (
        <Check className="w-4 h-4 text-[#06D6A0]" />
      ) : (
        <Copy className="w-4 h-4" />
      ),
      onClick: handleCopyLink,
    },
    {
      key: "preview",
      label: "معاينة الاختبار",
      icon: <Eye className="w-4 h-4" />,
      href: `/admin/quizzes/${quizId}/preview`,
    },
    {
      key: "edit",
      label: "تعديل الأسئلة",
      icon: <Pencil className="w-4 h-4" />,
      href: `/admin/quizzes/${quizId}/edit`,
    },
    {
      key: "regrade",
      label: "إعادة التصحيح",
      icon: <RefreshCw className={`w-4 h-4 ${isRegrading ? "animate-spin" : ""}`} />,
      onClick: handleRegrade,
      disabled: isRegrading,
    },
    {
      key: "export",
      label: "تصدير Excel",
      icon: <FileSpreadsheet className="w-4 h-4" />,
      href: `/api/quizzes/${quizId}/export`,
      download: true,
      tone: "primary",
    },
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-gray-100 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/admin/quizzes"
            className="p-2.5 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 flex-shrink-0"
          >
            <ArrowRight className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-2xl font-bold text-gray-900">
                {quiz.title}
              </h1>
              {renderQuizStatusBadge()}
            </div>
            <p className="text-xs sm:text-sm text-gray-500">
              تحليلات الأداء، تصحيح الأسئلة المقالية، وتصدير النتائج
            </p>
          </div>
        </div>

        {/* Mobile Quick Actions */}
        <div className="flex md:hidden items-center justify-end w-full pt-2 border-t border-gray-100">
          <QuickActionsDropdown label="خيارات سريعة" items={mobileQuickItems} />
        </div>

        {/* Desktop Action Bar */}
        <div className="hidden md:flex flex-wrap items-center gap-2.5">
          {quiz.status !== "PUBLISHED" || !quiz.isVisible ? (
            <button
              type="button"
              onClick={handleTogglePublish}
              className="px-4 py-2.5 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl text-sm font-bold hover:shadow-lg flex items-center gap-1.5"
            >
              <Globe className="w-4 h-4" />
              <span>نشر الآن</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleTogglePublish}
              className="px-4 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-bold hover:bg-gray-200 flex items-center gap-1.5"
            >
              <EyeOff className="w-4 h-4" />
              <span>إيقاف النشر</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyLink}
            className={`px-4 py-2.5 rounded-xl text-sm font-bold border flex items-center gap-1.5 transition-colors ${
              copiedLink
                ? "bg-[#06D6A0]/15 text-emerald-800 border-[#06D6A0]/40"
                : "bg-[#EF476F]/10 text-[#EF476F] border-[#EF476F]/30 hover:bg-[#EF476F]/20"
            }`}
          >
            {copiedLink ? (
              <Check className="w-4 h-4 text-[#06D6A0]" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            <span>{copiedLink ? "تم النسخ" : "نسخ الرابط"}</span>
          </button>
          <Link
            href={`/admin/quizzes/${quizId}/preview`}
            className="px-4 py-2.5 bg-[#FFC43D]/20 text-amber-900 border border-[#FFC43D]/50 rounded-xl text-sm font-bold hover:bg-[#FFC43D]/35 flex items-center gap-1.5 transition-colors"
          >
            <Eye className="w-4 h-4" />
            <span>معاينة</span>
          </Link>
          <Link
            href={`/admin/quizzes/${quizId}/edit`}
            className="px-4 py-2.5 bg-[#1B9AAA]/12 text-[#1B9AAA] border border-[#1B9AAA]/30 rounded-xl text-sm font-bold hover:bg-[#1B9AAA]/20 flex items-center gap-1.5 transition-colors"
          >
            <Pencil className="w-4 h-4" />
            <span>تعديل الأسئلة</span>
          </Link>
          <button
            type="button"
            disabled={isRegrading}
            onClick={handleRegrade}
            className="px-4 py-2.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-xl text-sm font-bold hover:bg-amber-100 flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw
              className={`w-4 h-4 ${isRegrading ? "animate-spin" : ""}`}
            />
            <span>إعادة التصحيح</span>
          </button>
          <a
            href={`/api/quizzes/${quizId}/export`}
            className="px-4 py-2.5 bg-gray-100 text-gray-800 border border-gray-300 rounded-xl text-sm font-bold hover:bg-gray-200 flex items-center gap-1.5 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-gray-600" />
            <span>تصدير Excel</span>
          </a>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold mb-2">
            <span>إجمالي المحاولات</span>
            <ClipboardCheck className="w-4 h-4 text-[#1B9AAA]" />
          </div>
          <div className="text-2xl font-bold text-gray-900">
            {summary.totalAttempts}
          </div>
          <div className="text-xs text-gray-500 mt-1">
            {summary.uniqueParticipants} طالب فريد
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold mb-2">
            <span>متوسط الدرجات</span>
            <Award className="w-4 h-4 text-[#06D6A0]" />
          </div>
          <div className="text-2xl font-bold text-[#06D6A0]">
            {summary.averagePercentage}%
          </div>
          <div className="text-xs text-gray-500 mt-1">
            متوسط {summary.averageScore} من {quiz.totalPoints}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold mb-2">
            <span>أعلى / أقل درجة</span>
            <Users className="w-4 h-4 text-[#1B9AAA]" />
          </div>
          <div className="text-2xl font-bold text-gray-900">
            {summary.highestScore} / {summary.lowestScore}
          </div>
          <div className="text-xs text-gray-500 mt-1">
            من إجمالي {quiz.totalPoints} درجة
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold mb-2">
            <span>بانتظار تصحيح المقالي</span>
            <Clock className="w-4 h-4 text-[#FFC43D]" />
          </div>
          <div className="text-2xl font-bold text-amber-600">
            {summary.pendingReviews}
          </div>
          <div className="text-xs text-gray-500 mt-1">محاولة تحتاج مراجعة</div>
        </div>
      </div>

      {/* Quick Result Visibility Control */}
      <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm font-bold text-gray-700">
          صلاحية إظهار النتيجة والإجابات للطلاب الآن:
        </div>
        <select
          value={quiz.resultVisibility}
          onChange={(e) =>
            updateVisibility(e.target.value as ResultVisibility)
          }
          className="px-4 py-2 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-[#1B9AAA] outline-none"
        >
          <option value="IMMEDIATE_WITH_ANSWERS">
            عرض الدرجة + الإجابات الصحيحة والتفسير
          </option>
          <option value="IMMEDIATE_SCORE_ONLY">
            عرض الدرجة فقط وإخفاء الإجابات الصحيحة
          </option>
          <option value="AFTER_MANUAL_RELEASE">
            إخفاء الدرجة والإجابات حتى اعتماد المستر
          </option>
        </select>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-gray-200 w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setTab("attempts")}
          className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
            tab === "attempts"
              ? "bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white shadow"
              : "text-gray-600 hover:bg-gray-50"
          }`}
        >
          المحاولات والنتائج ({filteredAttempts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("grading")}
          className={`px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-1.5 ${
            tab === "grading"
              ? "bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white shadow"
              : "text-gray-600 hover:bg-gray-50"
          }`}
        >
          <span>طابور تصحيح المقالي</span>
          {pendingQueue.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-xs bg-[#FFC43D] text-gray-900">
              {pendingQueue.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab("questions")}
          className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
            tab === "questions"
              ? "bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white shadow"
              : "text-gray-600 hover:bg-gray-50"
          }`}
        >
          تحليل الأسئلة ({questionStats.length})
        </button>
      </div>

      {/* Tab 1: Attempts */}
      {tab === "attempts" && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-4 border border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="بحث باسم الطالب أو رقم التليفون..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-4 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#1B9AAA]"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#1B9AAA]"
            >
              <option value="">كل حالات التصحيح</option>
              <option value="AUTO_GRADED">مصحح تلقائياً</option>
              <option value="PENDING_REVIEW">بانتظار تصحيح المقالي</option>
              <option value="GRADED">مكتمل التصحيح</option>
            </select>
          </div>

          <div className="space-y-3">
            {filteredAttempts.length === 0 ? (
              <div className="bg-white rounded-2xl p-10 text-center text-gray-500 border border-gray-100">
                لا توجد محاولات مطابقة
              </div>
            ) : (
              filteredAttempts.map((attempt) => {
                const badge = STATUS_BADGE[attempt.gradingStatus];
                const waStudentUrl = buildResultWhatsAppUrl({
                  phone: attempt.participant.phone,
                  studentName: attempt.participant.name,
                  quizTitle: quiz.title,
                  totalScore: attempt.totalScore,
                  maxScore: attempt.maxScore,
                  percentage: attempt.percentage,
                  gradingStatus: attempt.gradingStatus,
                  resultsUrl: origin
                    ? `${origin}/quizzes/results?phone=${attempt.participant.phone}`
                    : undefined,
                });
                const waParentUrl = attempt.participant.parentPhone
                  ? buildResultWhatsAppUrl({
                      phone: attempt.participant.parentPhone,
                      studentName: attempt.participant.name,
                      quizTitle: quiz.title,
                      totalScore: attempt.totalScore,
                      maxScore: attempt.maxScore,
                      percentage: attempt.percentage,
                      gradingStatus: attempt.gradingStatus,
                      resultsUrl: origin
                        ? `${origin}/quizzes/results?phone=${attempt.participant.phone}`
                        : undefined,
                    })
                  : null;

                return (
                  <div
                    key={attempt.id}
                    className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-gray-900">
                          {attempt.participant.name}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${badge?.cls || ""}`}
                        >
                          {badge?.label || attempt.gradingStatus}
                        </span>
                      </div>
                      <div className="text-xs text-gray-500 flex flex-wrap gap-3">
                        <span dir="ltr">{attempt.participant.phone}</span>
                        <span>محاولة #{attempt.attemptNumber}</span>
                        <span>{formatEgyptDate(attempt.submittedAt)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="text-left">
                        <div className="text-lg font-bold text-[#1B9AAA]">
                          {attempt.totalScore} / {attempt.maxScore}
                        </div>
                        <div className="text-xs font-semibold text-gray-500">
                          {Math.round(attempt.percentage)}%
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveAttemptId(attempt.id)}
                        className="px-3.5 py-2 bg-[#1B9AAA]/10 text-[#1B9AAA] rounded-xl text-xs font-bold hover:bg-[#1B9AAA]/20"
                      >
                        مراجعة / تصحيح
                      </button>

                      <a
                        href={waStudentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 bg-[#25D366]/10 text-[#25D366] rounded-xl hover:bg-[#25D366]/20"
                        title="إرسال النتيجة للطالب عبر واتساب"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>

                      {waParentUrl && (
                        <a
                          href={waParentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-2 bg-[#25D366]/10 text-[#128C7E] rounded-xl text-xs font-bold hover:bg-[#25D366]/20"
                          title="إرسال النتيجة لولي الأمر"
                        >
                          واتساب ولي الأمر
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteAttempt(attempt.id)}
                        className="p-2 text-[#EF476F] hover:bg-red-50 rounded-xl"
                        title="حذف المحاولة لإعادة الفتح"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Grading Queue */}
      {tab === "grading" && (
        <div className="space-y-3">
          {pendingQueue.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-gray-100">
              <CheckCircle2 className="w-12 h-12 text-[#06D6A0] mx-auto mb-3" />
              <div className="font-bold text-gray-900 text-lg">
                لا توجد إجابات مقالية بانتظار التصحيح
              </div>
              <p className="text-sm text-gray-500 mt-1">
                جميع المحاولات مصححة بالكامل.
              </p>
            </div>
          ) : (
            pendingQueue.map((attempt) => (
              <div
                key={attempt.id}
                className="bg-white rounded-2xl p-5 border border-amber-200 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="font-bold text-gray-900">
                    {attempt.participant.name}
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5" dir="ltr">
                    {attempt.participant.phone} • درجة التلقائي:{" "}
                    {attempt.autoScore}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveAttemptId(attempt.id)}
                  className="px-5 py-2.5 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl text-sm font-bold"
                >
                  تصحيح الآن
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Question Analysis */}
      {tab === "questions" && (
        <div className="space-y-3">
          {[...questionStats]
            .sort((a, b) => a.accuracyRate - b.accuracyRate)
            .map((stat, idx) => (
              <div
                key={stat.questionId}
                className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="font-semibold text-gray-900 text-sm sm:text-base">
                    <span className="text-[#1B9AAA] font-bold ml-1.5">
                      #{idx + 1}
                    </span>
                    <RichTextDisplay content={stat.prompt} as="span" />
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${
                      stat.accuracyRate >= 70
                        ? "bg-[#06D6A0]/15 text-emerald-800"
                        : stat.accuracyRate >= 40
                          ? "bg-[#FFC43D]/20 text-amber-800"
                          : "bg-[#EF476F]/15 text-[#EF476F]"
                    }`}
                  >
                    {stat.accuracyRate}% صح
                  </span>
                </div>
                <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      stat.accuracyRate >= 70
                        ? "bg-[#06D6A0]"
                        : stat.accuracyRate >= 40
                          ? "bg-[#FFC43D]"
                          : "bg-[#EF476F]"
                    }`}
                    style={{ width: `${stat.accuracyRate}%` }}
                  />
                </div>
                <div className="text-xs text-gray-500">
                  أجاب بشكل صحيح: {stat.correctCount} من {stat.totalResponses} طالب • الدرجة: {stat.points}
                </div>
              </div>
            ))}
        </div>
      )}

      {activeAttemptId && (
        <GradingModal
          attemptId={activeAttemptId}
          onClose={() => setActiveAttemptId(null)}
          onSaved={fetchAnalytics}
        />
      )}
    </div>
  );
}
