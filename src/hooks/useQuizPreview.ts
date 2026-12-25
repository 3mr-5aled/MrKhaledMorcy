"use client";

import type { NativeQuizDTO } from "@/types/quiz";
import { useEffect, useState } from "react";

export function useQuizPreview(quizId: string) {
  const [quiz, setQuiz] = useState<NativeQuizDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await fetch(`/api/quizzes/${quizId}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "تعذر تحميل بيانات الاختبار للمعاينة");
        }
        if (!cancelled) {
          setQuiz(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "حدث خطأ أثناء تحميل الاختبار",
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    if (quizId) {
      load();
    } else {
      setIsLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [quizId]);

  return { quiz, isLoading, error };
}
