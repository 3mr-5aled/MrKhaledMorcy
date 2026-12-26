"use client";

import type { Grade, Unit } from "@/types/entities";
import type { NativeQuizDTO } from "@/types/quiz";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

type PublicQuizListItem = Omit<NativeQuizDTO, "sections">;

function QuizzesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const gradeParam = searchParams.get("grade") || "";
  const unitParam = searchParams.get("unit") || "";

  const [grades, setGrades] = useState<Grade[]>([]);
  const [unitsByGrade, setUnitsByGrade] = useState<Record<string, Unit[]>>({});
  const [quizzesByKey, setQuizzesByKey] = useState<
    Record<string, PublicQuizListItem[]>
  >({});
  const [isLoading, setIsLoading] = useState(true);

  const activeGrade = grades.find((g) => g.slug === gradeParam) ?? null;
  const selectedGrade = activeGrade?.id ?? "";
  const hasLoadedUnits =
    Boolean(selectedGrade) && selectedGrade in unitsByGrade;
  const units = selectedGrade ? (unitsByGrade[selectedGrade] ?? []) : [];
  const activeUnit = unitParam
    ? (units.find((u) => u.slug === unitParam) ?? null)
    : null;
  const selectedUnit = activeUnit?.id ?? "";

  const queryKey = selectedGrade
    ? unitParam
      ? activeUnit
        ? `unit:${activeUnit.id}`
        : hasLoadedUnits
          ? `grade:${selectedGrade}`
          : ""
      : `grade:${selectedGrade}`
    : "";

  const quizzes = queryKey ? (quizzesByKey[queryKey] ?? []) : [];
  const isContentLoading =
    Boolean(selectedGrade) && (!queryKey || !(queryKey in quizzesByKey));

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch("/api/grades", { signal: controller.signal });
        if (!res.ok) throw new Error("Failed to fetch grades");
        const data = await res.json();
        if (!controller.signal.aborted) {
          setGrades(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          console.error("Error fetching grades:", error);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    })();
    return () => controller.abort();
  }, []);

  // Fetch units once per grade
  useEffect(() => {
    if (!selectedGrade || selectedGrade in unitsByGrade) return;

    const controller = new AbortController();
    void (async () => {
      try {
        const unitsRes = await fetch(`/api/units?gradeId=${selectedGrade}`, {
          signal: controller.signal,
        });
        if (!unitsRes.ok) throw new Error("Failed to fetch units");
        const unitsData = await unitsRes.json();
        if (controller.signal.aborted) return;
        const gradeUnits: Unit[] = Array.isArray(unitsData) ? unitsData : [];
        setUnitsByGrade((prev) => ({ ...prev, [selectedGrade]: gradeUnits }));
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          console.error("Error loading units:", error);
          setUnitsByGrade((prev) => ({ ...prev, [selectedGrade]: [] }));
        }
      }
    })();

    return () => controller.abort();
  }, [selectedGrade, unitsByGrade]);

  // Fetch quizzes once per resolved grade/unit queryKey
  useEffect(() => {
    if (!queryKey || queryKey in quizzesByKey) return;

    const controller = new AbortController();
    const [scope, id] = queryKey.split(":");
    const query = scope === "unit" ? `unitId=${id}` : `gradeId=${id}`;

    void (async () => {
      try {
        const quizzesRes = await fetch(`/api/quiz-public/quizzes?${query}`, {
          signal: controller.signal,
        });
        if (!quizzesRes.ok) throw new Error("Failed to fetch quizzes");
        const data = await quizzesRes.json();
        if (controller.signal.aborted) return;

        const publishedQuizzes: PublicQuizListItem[] = Array.isArray(data)
          ? data.filter(
              (quiz: PublicQuizListItem) =>
                quiz.status === "PUBLISHED" && quiz.isVisible === true,
            )
          : [];
        setQuizzesByKey((prev) => ({ ...prev, [queryKey]: publishedQuizzes }));
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          console.error("Error loading quizzes:", error);
          setQuizzesByKey((prev) => ({ ...prev, [queryKey]: [] }));
        }
      }
    })();

    return () => controller.abort();
  }, [queryKey, quizzesByKey]);

  const handleGradeSelect = (gradeSlug: string) => {
    if (!gradeSlug) {
      router.push("/quizzes", { scroll: false });
      return;
    }
    const params = new URLSearchParams();
    params.set("grade", gradeSlug);
    router.push(`/quizzes?${params.toString()}`, { scroll: false });
  };

  const handleUnitSelect = (unitSlug: string) => {
    const selectedGradeObj = grades.find((g) => g.id === selectedGrade);
    if (!selectedGradeObj?.slug) return;
    const params = new URLSearchParams();
    params.set("grade", selectedGradeObj.slug);
    if (unitSlug) params.set("unit", unitSlug);
    router.push(`/quizzes?${params.toString()}`, { scroll: false });
  };

  const groupedQuizzes = quizzes
    .filter((quiz) => quiz.status === "PUBLISHED" && quiz.isVisible === true)
    .reduce<Record<string, PublicQuizListItem[]>>((acc, quiz) => {
      const category = quiz.categoryType;
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push(quiz);
      return acc;
    }, {});

  const getCategoryTitle = (category: string, quiz?: PublicQuizListItem) => {
    switch (category) {
      case "LESSON":
        return "اختبارات الدروس";
      case "UNIT_EXERCISE":
        return "اختبارات على الوحدة";
      case "EXAM":
        return "امتحانات";
      case "OTHER":
        return quiz?.customTitle || "أخرى";
      default:
        return category;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pt-24 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Back Button */}
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-gray-600 hover:text-[#EF476F] transition-colors mb-8"
        >
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
          <span>العودة للرئيسية</span>
        </Link>

        {/* Page Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="w-20 h-20 rounded-2xl bg-[#FFC43D]/10 flex items-center justify-center mx-auto mb-6">
            <svg
              className="w-10 h-10 text-[#FFC43D]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">
            الاختبارات التفاعلية
          </h1>
          <p className="text-lg text-gray-600 mb-6">
            اختر المرحلة الدراسية (والوحدة اختيارياً) للوصول إلى الاختبارات
          </p>
          <Link
            href="/quizzes/results"
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-2xl font-bold shadow-md hover:shadow-lg transition-all"
          >
            <span>استعلم عن نتائجك برقم التليفون</span>
          </Link>
        </div>

        {/* Grade and Unit Selection */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-3">
              اختر المرحلة الدراسية
            </label>
            <select
              value={grades.find((g) => g.id === selectedGrade)?.slug || ""}
              onChange={(e) => handleGradeSelect(e.target.value)}
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
            >
              <option value="">-- اختر المرحلة --</option>
              {grades.map((grade) => (
                <option key={grade.id} value={grade.slug}>
                  {grade.name} - {grade.stage}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-3">
              اختر الوحدة (اختياري)
            </label>
            <select
              value={units.find((u) => u.id === selectedUnit)?.slug || ""}
              onChange={(e) => handleUnitSelect(e.target.value)}
              disabled={!selectedGrade || units.length === 0}
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all disabled:bg-gray-100 disabled:cursor-not-allowed"
            >
              <option value="">
                {selectedGrade && units.length === 0
                  ? "لا توجد وحدات لهذه المرحلة"
                  : "-- كل الوحدات --"}
              </option>
              {units.map((unit) => (
                <option key={unit.id} value={unit.slug}>
                  {unit.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quizzes Display */}
        {selectedGrade && isContentLoading && (
          <div className="space-y-6 animate-pulse">
            <div className="h-8 bg-gray-200 rounded-xl w-48 mb-4"></div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="bg-white rounded-2xl p-6 border border-gray-100 space-y-4">
                  <div className="h-6 bg-gray-200 rounded-lg w-3/4"></div>
                  <div className="h-4 bg-gray-200 rounded-lg w-1/2"></div>
                  <div className="h-10 bg-gray-200 rounded-xl w-full"></div>
                </div>
              ))}
            </div>
          </div>
        )}

        {selectedGrade && !isContentLoading && quizzes.length > 0 && (
          <div className="space-y-8">
            {Object.keys(groupedQuizzes).map((category) => (
              <div key={category}>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">
                  {getCategoryTitle(category, groupedQuizzes[category][0])}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[...groupedQuizzes[category]]
                    .sort((a, b) => a.order - b.order)
                    .map((quiz) => (
                      <div
                        key={quiz.id}
                        className="bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold mb-2 ${
                                quiz.mode === "GOOGLE_FORM"
                                  ? "bg-gray-100 text-gray-600"
                                  : "bg-[#1B9AAA]/10 text-[#1B9AAA]"
                              }`}
                            >
                              {quiz.mode === "GOOGLE_FORM"
                                ? "نموذج خارجي"
                                : `اختبار تفاعلي${quiz._count?.questions ? ` • ${quiz._count.questions} سؤال` : ""}`}
                            </span>
                            <h3 className="text-lg font-bold text-gray-900">
                              {quiz.title}
                            </h3>
                            {!selectedUnit &&
                              (quiz.unit?.name || quiz.lesson?.unit?.name) && (
                                <p className="text-xs text-gray-500 mt-1">
                                  {quiz.unit?.name || quiz.lesson?.unit?.name}
                                </p>
                              )}
                          </div>
                          {quiz.duration && (
                            <span className="flex items-center gap-1 text-sm text-gray-500 bg-gray-100 px-3 py-1 rounded-lg mr-2">
                              <svg
                                className="w-4 h-4"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                                />
                              </svg>
                              {quiz.duration} دقيقة
                            </span>
                          )}
                        </div>
                        {quiz.description && (
                          <p className="text-sm text-gray-600 mb-4">
                            {quiz.description}
                          </p>
                        )}

                        <Link
                          href={`/quizzes/${quiz.id}`}
                          className="w-full inline-flex items-center gap-2 bg-gradient-to-r from-[#FFC43D] to-[#EF476F] text-white px-4 py-3 rounded-xl font-semibold hover:shadow-lg transition-all justify-center"
                        >
                          <svg
                            className="w-5 h-5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                          </svg>
                          ابدأ الاختبار
                        </Link>
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {selectedGrade && !isContentLoading && quizzes.length === 0 && (
          <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-gray-100">
            <div className="w-20 h-20 rounded-2xl bg-gray-100 flex items-center justify-center mx-auto mb-4">
              <svg
                className="w-10 h-10 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">
              لا توجد اختبارات متاحة
            </h3>
            <p className="text-gray-600">
              لم يتم إضافة اختبارات متاحة حالياً. تحقق لاحقاً!
            </p>
          </div>
        )}

        {/* Help Section */}
        <div className="mt-12 bg-gradient-to-br from-[#FFC43D]/10 to-[#EF476F]/10 rounded-3xl p-8 border border-[#FFC43D]/20">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="flex-1">
              <h3 className="text-xl font-bold text-gray-900 mb-2">
                بحاجة للمساعدة؟
              </h3>
              <p className="text-gray-600 mb-4">
                إذا كنت بحاجة لمساعدة في الوصول إلى الاختبارات أو لديك أي
                استفسار، تواصل معنا عبر واتساب
              </p>
              <a
                href="https://wa.me/201023144722"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-gradient-to-r from-[#FFC43D] to-[#EF476F] text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all"
              >
                <svg
                  className="w-5 h-5"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.890-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                </svg>
                تواصل معنا
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function QuizzesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          Loading...
        </div>
      }
    >
      <QuizzesContent />
    </Suspense>
  );
}
