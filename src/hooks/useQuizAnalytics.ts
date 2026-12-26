"use client";

import showToast from "@/lib/toast";
import type {
  QuestionAccuracyStat,
  QuizAnalyticsSummary,
  QuizAttemptListItem,
  ResultVisibility,
} from "@/types/quiz";
import { useCallback, useEffect, useState } from "react";

export interface QuizAnalyticsMeta {
  id: string;
  title: string;
  mode: "NATIVE" | "GOOGLE_FORM";
  status: "DRAFT" | "SCHEDULED" | "PUBLISHED";
  publishAt: string | null;
  isVisible: boolean;
  resultVisibility: ResultVisibility;
  totalPoints: number;
  duration: number | null;
  maxAttempts: number;
}

export function useQuizAnalytics(quizId: string) {
  const [quiz, setQuiz] = useState<QuizAnalyticsMeta | null>(null);
  const [summary, setSummary] = useState<QuizAnalyticsSummary | null>(null);
  const [questionStats, setQuestionStats] = useState<QuestionAccuracyStat[]>(
    [],
  );
  const [attempts, setAttempts] = useState<QuizAttemptListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);
  const [isRegrading, setIsRegrading] = useState(false);

  const fetchAnalytics = useCallback(async () => {
    try {
      const res = await fetch(`/api/quizzes/${quizId}/analytics`);
      if (!res.ok) throw new Error("تعذر تحميل تحليلات الاختبار");
      const data = await res.json();
      setQuiz(data.quiz);
      setSummary(data.summary);
      setQuestionStats(data.questionStats || []);
      setAttempts(data.attempts || []);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "حدث خطأ أثناء جلب التحليلات",
      );
    } finally {
      setIsLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    void (async () => {
      await fetchAnalytics();
    })();
  }, [fetchAnalytics]);

  const updateVisibility = async (resultVisibility: ResultVisibility) => {
    try {
      const res = await fetch(`/api/quizzes/${quizId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resultVisibility }),
      });
      if (!res.ok) throw new Error("فشل تحديث إعدادات النتيجة");
      setQuiz((prev) => (prev ? { ...prev, resultVisibility } : prev));
      showToast.success("تم تحديث صلاحية عرض النتائج");
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    }
  };

  const handleTogglePublish = async () => {
    if (!quiz) return;
    const isPublished = quiz.status === "PUBLISHED" && quiz.isVisible;
    try {
      const res = await fetch(`/api/quizzes/${quizId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isPublished
            ? { status: "DRAFT", publishAt: null }
            : { status: "PUBLISHED", isVisible: true, publishAt: null },
        ),
      });
      if (!res.ok) throw new Error("فشل تحديث حالة النشر");
      const data = await res.json();
      setQuiz((prev) =>
        prev
          ? {
              ...prev,
              status: data.status,
              isVisible: data.isVisible,
              publishAt: data.publishAt,
            }
          : prev,
      );
      showToast.success(
        isPublished
          ? "تم إيقاف نشر الاختبار وتحويله لمسودة"
          : "تم نشر الاختبار بنجاح وهو متاح الآن للطلاب!",
      );
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    }
  };

  const handleRegrade = async () => {
    setIsRegrading(true);
    try {
      const res = await fetch(`/api/quizzes/${quizId}/regrade`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل إعادة التصحيح");
      showToast.success(`تمت إعادة تصحيح ${data.attemptsUpdated} محاولة`);
      await fetchAnalytics();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    } finally {
      setIsRegrading(false);
    }
  };

  const handleDeleteAttempt = async (attemptId: string) => {
    if (!confirm("هل أنت متأكد من حذف هذه المحاولة؟ سيتمكن الطالب من إعادة الحل.")) {
      return;
    }
    try {
      const res = await fetch(`/api/quizzes/attempts/${attemptId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("فشل حذف المحاولة");
      showToast.success("تم حذف المحاولة");
      await fetchAnalytics();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    }
  };

  const filteredAttempts = attempts.filter((a) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      a.participant.name.toLowerCase().includes(q) ||
      a.participant.phone.includes(q);
    const matchesStatus = !statusFilter || a.gradingStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const pendingQueue = attempts.filter(
    (a) => a.gradingStatus === "PENDING_REVIEW",
  );

  return {
    quiz,
    summary,
    questionStats,
    attempts,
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
  };
}
