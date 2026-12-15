"use client";

import { formatForDateTimeInput, toUTC } from "@/lib/dateUtils";
import type { ParsedQuizImport } from "@/lib/quizJsonImport";
import showToast from "@/lib/toast";
import type {
  QuizCategoryType,
  QuizPublishStatus,
  QuizQuestionDTO,
  QuizSectionDTO,
  ResultVisibility,
} from "@/types/quiz";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export interface QuizBuilderSettings {
  title: string;
  description: string;
  gradeId: string;
  unitId: string;
  lessonId: string;
  categoryType: QuizCategoryType;
  customTitle: string;
  duration: string;
  maxAttempts: number;
  resultVisibility: ResultVisibility;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  publishAt: string; // YYYY-MM-DDTHH:mm in Egypt time
  status: QuizPublishStatus;
  isVisible: boolean;
  order: number;
}

const defaultSettings: QuizBuilderSettings = {
  title: "",
  description: "",
  gradeId: "",
  unitId: "",
  lessonId: "",
  categoryType: "LESSON",
  customTitle: "",
  duration: "",
  maxAttempts: 1,
  resultVisibility: "IMMEDIATE_WITH_ANSWERS",
  shuffleQuestions: false,
  shuffleOptions: false,
  publishAt: "",
  status: "DRAFT",
  isVisible: true,
  order: 0,
};

export function createEmptyQuestion(order = 0): QuizQuestionDTO {
  return {
    type: "SINGLE_CHOICE",
    prompt: "",
    imageUrl: null,
    needsImage: false,
    imageHint: null,
    points: 1,
    options: [
      { id: "a", text: "" },
      { id: "b", text: "" },
      { id: "c", text: "" },
      { id: "d", text: "" },
    ],
    correctAnswers: ["a"],
    explanation: "",
    isRequired: true,
    order,
  };
}

export function createEmptySection(order = 0): QuizSectionDTO {
  return {
    title: "",
    description: "",
    passageText: "",
    passageImage: null,
    needsImage: false,
    imageHint: null,
    order,
    questions: [createEmptyQuestion(0)],
  };
}

function normalizeLoadedSections(
  rawSections: QuizSectionDTO[],
): QuizSectionDTO[] {
  return rawSections.map((sec, sIdx) => ({
    ...sec,
    title: sec.title || "",
    description: sec.description || "",
    passageText: sec.passageText || "",
    order: sIdx,
    questions: (sec.questions || []).map((ques, qIdx) => ({
      ...ques,
      options: Array.isArray(ques.options) ? ques.options : [],
      correctAnswers: Array.isArray(ques.correctAnswers)
        ? ques.correctAnswers
        : [],
      explanation: ques.explanation || "",
      order: qIdx,
    })),
  }));
}

export function useQuizBuilder(quizId?: string) {
  const router = useRouter();
  const [settings, setSettings] =
    useState<QuizBuilderSettings>(defaultSettings);
  const [sections, setSections] = useState<QuizSectionDTO[]>([
    createEmptySection(0),
  ]);
  const [grades, setGrades] = useState<Array<{ id: string; name: string }>>([]);
  const [units, setUnits] = useState<Array<{ id: string; name: string }>>([]);
  const [lessons, setLessons] = useState<Array<{ id: string; name: string }>>(
    [],
  );

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isRegrading, setIsRegrading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [attemptsCount, setAttemptsCount] = useState(0);
  const [needsRegrade, setNeedsRegrade] = useState(false);
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [activeTab, setActiveTab] = useState<"questions" | "settings">(
    "questions",
  );

  useEffect(() => {
    const load = async () => {
      try {
        const gradesRes = await fetch("/api/grades");
        const gradesData = await gradesRes.json();
        setGrades(Array.isArray(gradesData) ? gradesData : []);

        if (quizId) {
          const quizRes = await fetch(`/api/quizzes/${quizId}`);
          if (!quizRes.ok) {
            throw new Error("تعذر تحميل بيانات الاختبار");
          }
          const q = await quizRes.json();
          setAttemptsCount(q._count?.attempts ?? 0);

          const resolvedGradeId =
            q.gradeId || q.unit?.gradeId || q.lesson?.unit?.gradeId || "";
          const resolvedUnitId = q.unitId || q.lesson?.unitId || "";

          if (resolvedGradeId) {
            const uRes = await fetch(`/api/units?gradeId=${resolvedGradeId}`);
            setUnits(await uRes.json());
          }
          if (resolvedUnitId) {
            const lRes = await fetch(`/api/lessons?unitId=${resolvedUnitId}`);
            setLessons(await lRes.json());
          }

          setSettings({
            title: q.title || "",
            description: q.description || "",
            gradeId: resolvedGradeId,
            unitId: resolvedUnitId,
            lessonId: q.lessonId || "",
            categoryType: q.categoryType || "LESSON",
            customTitle: q.customTitle || "",
            duration: q.duration ? String(q.duration) : "",
            maxAttempts: q.maxAttempts ?? 1,
            resultVisibility: q.resultVisibility || "IMMEDIATE_WITH_ANSWERS",
            shuffleQuestions: Boolean(q.shuffleQuestions),
            shuffleOptions: Boolean(q.shuffleOptions),
            publishAt: q.publishAt ? formatForDateTimeInput(q.publishAt) : "",
            status: q.status || "DRAFT",
            isVisible: q.isVisible ?? true,
            order: q.order ?? 0,
          });

          if (Array.isArray(q.sections) && q.sections.length > 0) {
            setSections(normalizeLoadedSections(q.sections));
          }
        }
      } catch (err) {
        showToast.error(
          err instanceof Error ? err.message : "حدث خطأ أثناء تحميل البيانات",
        );
      } finally {
        setIsLoading(false);
      }
    };

    load();
  }, [quizId]);

  const handleGradeChange = async (gradeId: string) => {
    setSettings((prev) => ({
      ...prev,
      gradeId,
      unitId: "",
      lessonId: "",
    }));
    setLessons([]);
    if (!gradeId) {
      setUnits([]);
      return;
    }
    try {
      const res = await fetch(`/api/units?gradeId=${gradeId}`);
      setUnits(await res.json());
    } catch {
      showToast.error("حدث خطأ أثناء جلب الوحدات");
    }
  };

  const handleUnitChange = async (unitId: string) => {
    setSettings((prev) => ({ ...prev, unitId, lessonId: "" }));
    if (!unitId) {
      setLessons([]);
      return;
    }
    try {
      const res = await fetch(`/api/lessons?unitId=${unitId}`);
      setLessons(await res.json());
    } catch {
      showToast.error("حدث خطأ أثناء جلب الدروس");
    }
  };

  const applyJsonImport = (imported: ParsedQuizImport) => {
    if (
      attemptsCount > 0 &&
      !confirm(
        "هذا الاختبار عليه محاولات طلاب بالفعل. استيراد JSON سيستبدل جميع الأقسام والأسئلة الحالية. هل تريد المتابعة؟",
      )
    ) {
      return;
    }

    setSections(imported.sections);
    setSettings((prev) => ({
      ...prev,
      title: imported.title || prev.title,
      description: imported.description ?? prev.description,
      duration:
        imported.duration !== undefined && imported.duration !== null
          ? String(imported.duration)
          : prev.duration,
    }));
    setShowJsonModal(false);
    setActiveTab("questions");
    showToast.success(
      `تم استيراد ${imported.stats.questionCount} سؤال (${imported.stats.totalPoints} درجة)`,
    );
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    const fd = new FormData();
    fd.append("file", file);
    if (quizId) fd.append("quizId", quizId);

    try {
      const res = await fetch("/api/quizzes/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "فشل رفع الصورة");
      }
      showToast.success("تم رفع الصورة بنجاح");
      return data.url as string;
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "حدث خطأ أثناء رفع الصورة",
      );
      return null;
    }
  };

  const handleSave = async (override?: {
    status?: QuizPublishStatus;
    isVisible?: boolean;
    publishAt?: string;
  }) => {
    const effectiveSettings = override
      ? { ...settings, ...override }
      : settings;

    if (!effectiveSettings.title.trim()) {
      setActiveTab("settings");
      showToast.error("يرجى إدخال عنوان الاختبار");
      return;
    }

    if (
      !effectiveSettings.gradeId &&
      !effectiveSettings.unitId &&
      !effectiveSettings.lessonId
    ) {
      setActiveTab("settings");
      showToast.error("يرجى اختيار المرحلة أو الوحدة أو الدرس");
      return;
    }

    const totalQuestions = sections.reduce(
      (sum, s) => sum + s.questions.length,
      0,
    );
    if (totalQuestions === 0) {
      setActiveTab("questions");
      showToast.error("يجب إضافة سؤال واحد على الأقل");
      return;
    }

    for (let sIdx = 0; sIdx < sections.length; sIdx++) {
      const sec = sections[sIdx];
      for (let qIdx = 0; qIdx < sec.questions.length; qIdx++) {
        const q = sec.questions[qIdx];
        if (!q.prompt.trim()) {
          setActiveTab("questions");
          showToast.error(
            `القسم ${sIdx + 1} - السؤال ${qIdx + 1}: نص السؤال مطلوب`,
          );
          return;
        }
        if (q.type === "SINGLE_CHOICE" || q.type === "MULTIPLE_CHOICE") {
          const validOpts = q.options.filter((o) => o.text.trim().length > 0);
          if (validOpts.length < 2) {
            setActiveTab("questions");
            showToast.error(
              `القسم ${sIdx + 1} - السؤال ${qIdx + 1}: أضف اختيارين على الأقل`,
            );
            return;
          }
          if (q.correctAnswers.length === 0) {
            setActiveTab("questions");
            showToast.error(
              `القسم ${sIdx + 1} - السؤال ${qIdx + 1}: حدد الإجابة الصحيحة`,
            );
            return;
          }
        }
      }
    }

    setIsSaving(true);
    try {
      const publishAtIso = effectiveSettings.publishAt
        ? toUTC(effectiveSettings.publishAt)?.toISOString() ?? null
        : null;

      const payload = {
        title: effectiveSettings.title.trim(),
        description: effectiveSettings.description.trim() || null,
        mode: "NATIVE" as const,
        lessonId: effectiveSettings.lessonId || null,
        unitId: effectiveSettings.unitId || null,
        gradeId: effectiveSettings.gradeId || null,
        categoryType: effectiveSettings.categoryType,
        customTitle:
          effectiveSettings.categoryType === "OTHER"
            ? effectiveSettings.customTitle.trim() || null
            : null,
        duration: effectiveSettings.duration
          ? parseInt(effectiveSettings.duration, 10)
          : null,
        maxAttempts: effectiveSettings.maxAttempts,
        resultVisibility: effectiveSettings.resultVisibility,
        shuffleQuestions: effectiveSettings.shuffleQuestions,
        shuffleOptions: effectiveSettings.shuffleOptions,
        publishAt: publishAtIso,
        status: effectiveSettings.status,
        isVisible: effectiveSettings.isVisible,
        order: effectiveSettings.order,
        sections: sections.map((sec, sIdx) => ({
          ...(sec.id && { id: sec.id }),
          title: sec.title?.trim() || null,
          description: sec.description?.trim() || null,
          passageText: sec.passageText?.trim() || null,
          passageImage: sec.passageImage || null,
          needsImage: Boolean(sec.needsImage),
          imageHint: sec.imageHint?.trim() || null,
          order: sIdx,
          questions: sec.questions.map((q, qIdx) => ({
            ...(q.id && { id: q.id }),
            type: q.type,
            prompt: q.prompt.trim(),
            imageUrl: q.imageUrl || null,
            needsImage: Boolean(q.needsImage),
            imageHint: q.imageHint?.trim() || null,
            points: Number(q.points) || 0,
            options: q.options
              .filter((o) => o.text.trim().length > 0)
              .map((o) => ({
                id: o.id,
                text: o.text.trim(),
                imageUrl: o.imageUrl || null,
              })),
            correctAnswers: q.correctAnswers,
            explanation: q.explanation?.trim() || null,
            isRequired: q.isRequired,
            order: qIdx,
          })),
        })),
      };

      const url = quizId ? `/api/quizzes/${quizId}` : "/api/quizzes";
      const method = quizId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "فشل حفظ الاختبار");
      }

      if (override?.status === "PUBLISHED") {
        showToast.success("تم نشر الاختبار بنجاح وهو متاح الآن للطلاب!");
      } else if (override?.status === "DRAFT") {
        showToast.success("تم تحويل الاختبار إلى مسودة");
      } else {
        showToast.success(
          quizId ? "تم تحديث الاختبار بنجاح" : "تم إنشاء الاختبار بنجاح",
        );
      }

      if (!quizId) {
        router.push(`/admin/quizzes/${data.id}/edit`);
      } else {
        setSettings((prev) => ({
          ...prev,
          status: data.status || effectiveSettings.status,
          isVisible:
            data.isVisible !== undefined
              ? data.isVisible
              : effectiveSettings.isVisible,
          publishAt: data.publishAt
            ? formatForDateTimeInput(data.publishAt)
            : "",
        }));
        if (Array.isArray(data.sections) && data.sections.length > 0) {
          setSections(normalizeLoadedSections(data.sections));
        }
        if (data.needsRegrade) {
          setNeedsRegrade(true);
        }
      }
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "حدث خطأ أثناء الحفظ",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleRegrade = async () => {
    if (!quizId) return;
    setIsRegrading(true);
    try {
      const res = await fetch(`/api/quizzes/${quizId}/regrade`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "فشل إعادة التصحيح");
      }
      setNeedsRegrade(false);
      showToast.success(
        `تمت إعادة تصحيح ${data.attemptsUpdated} محاولة بنجاح`,
      );
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "حدث خطأ أثناء إعادة التصحيح",
      );
    } finally {
      setIsRegrading(false);
    }
  };

  const handlePublishNow = () =>
    handleSave({ status: "PUBLISHED", isVisible: true, publishAt: "" });

  const handleUnpublish = () =>
    handleSave({ status: "DRAFT", publishAt: "" });

  const handleCopyLink = async () => {
    if (!quizId) return;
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

  const totalPoints = sections.reduce(
    (sum, s) => sum + s.questions.reduce((qs, q) => qs + (Number(q.points) || 0), 0),
    0,
  );
  const totalQuestions = sections.reduce(
    (sum, s) => sum + s.questions.length,
    0,
  );
  const missingImagesCount = sections.reduce((sum, s) => {
    const secMissing = s.needsImage && !s.passageImage ? 1 : 0;
    const qMissing = s.questions.filter((q) => q.needsImage && !q.imageUrl).length;
    return sum + secMissing + qMissing;
  }, 0);

  return {
    settings,
    setSettings,
    sections,
    setSections,
    grades,
    units,
    lessons,
    isLoading,
    isSaving,
    isRegrading,
    copiedLink,
    attemptsCount,
    needsRegrade,
    showJsonModal,
    setShowJsonModal,
    activeTab,
    setActiveTab,
    totalPoints,
    totalQuestions,
    missingImagesCount,
    handleGradeChange,
    handleUnitChange,
    applyJsonImport,
    uploadImage,
    handleSave,
    handlePublishNow,
    handleUnpublish,
    handleRegrade,
    handleCopyLink,
  };
}
