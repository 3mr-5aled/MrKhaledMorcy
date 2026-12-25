"use client";

import type { NativeQuizDTO } from "@/types/quiz";
import { AlertCircle, Loader2 } from "lucide-react";
import Link from "next/link";
import type React from "react";

interface QuizStartScreenProps {
  quiz: NativeQuizDTO;
  questionCount: number;
  name: string;
  phone: string;
  parentPhone: string;
  startError: string | null;
  isChecking: boolean;
  onNameChange: (val: string) => void;
  onPhoneChange: (val: string) => void;
  onPhoneBlur: () => void;
  onParentPhoneChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export default function QuizStartScreen({
  quiz,
  questionCount,
  name,
  phone,
  parentPhone,
  startError,
  isChecking,
  onNameChange,
  onPhoneChange,
  onPhoneBlur,
  onParentPhoneChange,
  onSubmit,
}: QuizStartScreenProps) {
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
                {questionCount}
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

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1.5">
                رقم موبايل الطالب *
              </label>
              <input
                type="tel"
                inputMode="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => onPhoneChange(e.target.value)}
                onBlur={onPhoneBlur}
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
                onChange={(e) => onNameChange(e.target.value)}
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
                onChange={(e) => onParentPhoneChange(e.target.value)}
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
