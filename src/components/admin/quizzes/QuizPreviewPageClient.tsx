"use client";

import QuizPreviewShell from "@/components/admin/quizzes/QuizPreviewShell";
import { useQuizPreview } from "@/hooks/useQuizPreview";
import { toSafeHref } from "@/lib/urlSafety";
import { AlertCircle, ArrowRight, ExternalLink, Loader2 } from "lucide-react";
import Link from "next/link";

interface QuizPreviewPageClientProps {
  quizId: string;
}

export default function QuizPreviewPageClient({
  quizId,
}: QuizPreviewPageClientProps) {
  const { quiz, isLoading, error } = useQuizPreview(quizId);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center space-y-3">
          <Loader2 className="w-10 h-10 animate-spin text-[#1B9AAA] mx-auto" />
          <p className="text-sm font-semibold text-gray-600">
            جاري تجهيز معاينة الاختبار...
          </p>
        </div>
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center shadow-sm border border-gray-200 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#EF476F]/10 text-[#EF476F] flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-gray-900">تعذر فتح المعاينة</h1>
          <p className="text-sm text-gray-600">
            {error || "الاختبار غير موجود"}
          </p>
          <Link
            href="/admin/quizzes"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold text-sm"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة لإدارة الاختبارات</span>
          </Link>
        </div>
      </div>
    );
  }

  if (quiz.mode === "GOOGLE_FORM") {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center shadow-sm border border-gray-200 space-y-4">
          <h1 className="text-xl font-bold text-gray-900">{quiz.title}</h1>
          <p className="text-sm text-gray-600">
            هذا الاختبار من نوع Google Form خارجي. يمكنك فتح النموذج مباشرة
            للمعاينة.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            {toSafeHref(quiz.googleFormUrl) && (
              <a
                href={toSafeHref(quiz.googleFormUrl)!}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2.5 px-4 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                <span>فتح Google Form</span>
              </a>
            )}
            <Link
              href="/admin/quizzes"
              className="flex-1 py-2.5 px-4 border border-gray-200 text-gray-700 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
            >
              <ArrowRight className="w-4 h-4" />
              <span>رجوع</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <QuizPreviewShell
      quiz={quiz}
      backHref="/admin/quizzes"
      editHref={`/admin/quizzes/${quizId}/edit`}
    />
  );
}
