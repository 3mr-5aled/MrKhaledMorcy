"use client";

import { egyptWallClockDateToUTC, toEgyptTime } from "@/lib/dateUtils";
import showToast from "@/lib/toast";
import { toSafeYouTubeEmbedUrl } from "@/lib/urlSafety";
import type {
  Answer,
  AnswerFormData,
  Grade,
  Lesson,
  Unit,
} from "@/types/entities";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

const DEFAULT_FORM: AnswerFormData = {
  title: "",
  description: "",
  type: "PDF",
  url: "",
  images: [],
  thumbnails: [],
  externalUrl: "",
  lessonId: "",
  categoryType: "LESSON",
  customTitle: "",
  order: 0,
  publishAt: null,
  status: "DRAFT",
  isVisible: true,
};

export function useAnswerEditor(answerId?: string) {
  const router = useRouter();
  const [editingAnswer, setEditingAnswer] = useState<Answer | null>(null);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [formData, setFormData] = useState<AnswerFormData>(DEFAULT_FORM);
  const [selectedGrade, setSelectedGrade] = useState("");
  const [selectedUnit, setSelectedUnit] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);

  const getYouTubeEmbedUrl = useCallback(
    (url: string) => toSafeYouTubeEmbedUrl(url) ?? "",
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const gradesRes = await fetch("/api/grades", {
          signal: controller.signal,
        });
        const gradesData = gradesRes.ok ? await gradesRes.json() : [];
        if (controller.signal.aborted) return;
        setGrades(Array.isArray(gradesData) ? gradesData : []);

        if (answerId) {
          const answerRes = await fetch(`/api/answers/${answerId}`, {
            signal: controller.signal,
          });
          if (!answerRes.ok) {
            throw new Error("الإجابة غير موجودة");
          }
          const answer: Answer = await answerRes.json();
          if (controller.signal.aborted) return;

          setEditingAnswer(answer);

          const gradeId = answer.gradeId || answer.lesson?.unit?.gradeId || "";
          const unitId = answer.unitId || answer.lesson?.unitId || "";

          setSelectedGrade(gradeId);
          setSelectedUnit(unitId);

          const [unitsData, lessonsData] = await Promise.all([
            gradeId
              ? fetch(`/api/units?gradeId=${gradeId}`, {
                  signal: controller.signal,
                }).then((r) => (r.ok ? r.json() : []))
              : Promise.resolve([]),
            unitId
              ? fetch(`/api/lessons?unitId=${unitId}`, {
                  signal: controller.signal,
                }).then((r) => (r.ok ? r.json() : []))
              : Promise.resolve([]),
          ]);

          if (controller.signal.aborted) return;
          setUnits(Array.isArray(unitsData) ? unitsData : []);
          setLessons(Array.isArray(lessonsData) ? lessonsData : []);

          setFormData({
            title: answer.title,
            description: answer.description || "",
            type: answer.type,
            url: answer.url || "",
            images: answer.images || [],
            thumbnails: answer.thumbnails || [],
            externalUrl: answer.externalUrl || "",
            lessonId: answer.lessonId || "",
            categoryType: answer.categoryType,
            customTitle: answer.customTitle || "",
            order: answer.order || 0,
            publishAt: answer.publishAt ? toEgyptTime(answer.publishAt) : null,
            status: answer.status || "DRAFT",
            isVisible: answer.isVisible !== undefined ? answer.isVisible : true,
          });
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        showToast.error(
          err instanceof Error ? err.message : "تعذر تحميل بيانات الإجابة",
        );
        if (answerId) {
          router.push("/admin/answers");
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [answerId, router]);

  const handleGradeChange = async (gradeId: string) => {
    setSelectedGrade(gradeId);
    setSelectedUnit("");
    setFormData((prev) => ({ ...prev, lessonId: "" }));

    if (gradeId) {
      const res = await fetch(`/api/units?gradeId=${gradeId}`);
      const data = res.ok ? await res.json() : [];
      setUnits(Array.isArray(data) ? data : []);
      setLessons([]);
    } else {
      setUnits([]);
      setLessons([]);
    }
  };

  const handleUnitChange = async (unitId: string) => {
    setSelectedUnit(unitId);
    setFormData((prev) => ({ ...prev, lessonId: "" }));

    if (unitId) {
      const res = await fetch(`/api/lessons?unitId=${unitId}`);
      const data = res.ok ? await res.json() : [];
      setLessons(Array.isArray(data) ? data : []);
    } else {
      setLessons([]);
    }
  };

  const handleFileUpload = async (file: File) => {
    const uploadFormData = new FormData();
    uploadFormData.append("file", file);
    uploadFormData.append("gradeId", selectedGrade);
    uploadFormData.append("unitId", selectedUnit);
    uploadFormData.append("type", formData.type === "PDF" ? "pdf" : "image");

    let progressInterval: ReturnType<typeof setInterval> | null = null;
    try {
      setUploadProgress(10);
      progressInterval = setInterval(() => {
        setUploadProgress((prev) => Math.min(prev + 10, 90));
      }, 200);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: uploadFormData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "فشل رفع الملف");
      }

      setUploadProgress(100);

      if (formData.type === "IMAGE") {
        setFormData((prev) => ({
          ...prev,
          images: [...prev.images, data.path],
          thumbnails: [...prev.thumbnails, data.thumbnail || data.path],
        }));
      } else {
        setFormData((prev) => ({
          ...prev,
          url: data.path,
        }));
      }

      showToast.success("تم رفع الملف بنجاح");
    } catch (error: unknown) {
      showToast.error(
        error instanceof Error ? error.message : "حدث خطأ أثناء رفع الملف",
      );
    } finally {
      if (progressInterval) clearInterval(progressInterval);
      setUploadProgress(0);
    }
  };

  const handleRemovePdf = async () => {
    const isSavedOnServer = editingAnswer?.url === formData.url;
    if (isSavedOnServer) {
      setFormData((prev) => ({ ...prev, url: "" }));
      showToast.success("تم إزالة الملف (سيُحذف نهائياً عند حفظ التعديلات)");
      return;
    }

    try {
      const response = await fetch(
        `/api/upload?path=${encodeURIComponent(formData.url)}`,
        { method: "DELETE" },
      );

      if (!response.ok) {
        throw new Error("فشل حذف الملف");
      }

      setFormData((prev) => ({ ...prev, url: "" }));
      showToast.success("تم حذف الملف بنجاح");
    } catch (error) {
      console.error("Error deleting file:", error);
      showToast.error("حدث خطأ أثناء حذف الملف");
    }
  };

  const handleRemoveImage = async (imagePath: string, index: number) => {
    const isSavedOnServer = Boolean(editingAnswer?.images?.includes(imagePath));
    if (isSavedOnServer) {
      setFormData((prev) => ({
        ...prev,
        images: prev.images.filter((_, i) => i !== index),
        thumbnails: prev.thumbnails.filter((_, i) => i !== index),
      }));
      showToast.success("تم إزالة الصورة (ستُحذف نهائياً عند حفظ التعديلات)");
      return;
    }

    try {
      const response = await fetch(
        `/api/upload?path=${encodeURIComponent(imagePath)}`,
        { method: "DELETE" },
      );

      if (!response.ok) {
        throw new Error("فشل حذف الصورة");
      }

      setFormData((prev) => ({
        ...prev,
        images: prev.images.filter((_, i) => i !== index),
        thumbnails: prev.thumbnails.filter((_, i) => i !== index),
      }));
      showToast.success("تم حذف الصورة بنجاح");
    } catch (error) {
      console.error("Error deleting image:", error);
      showToast.error("حدث خطأ أثناء حذف الصورة");
    }
  };

  const saveAnswer = async (overrides?: Partial<AnswerFormData>) => {
    if (isSaving) return;

    const merged: AnswerFormData = { ...formData, ...overrides };

    if (!merged.title.trim()) {
      showToast.error("يرجى إدخال عنوان الإجابة");
      return;
    }
    if (!selectedGrade || !selectedUnit) {
      showToast.error("يرجى اختيار المرحلة الدراسية والوحدة");
      return;
    }
    if (merged.categoryType === "LESSON" && !merged.lessonId) {
      showToast.error("يرجى اختيار الدرس");
      return;
    }
    if (merged.type === "PDF" && !merged.url) {
      showToast.error("يرجى رفع ملف PDF أولاً");
      return;
    }
    if (
      merged.type === "IMAGE" &&
      merged.images.length === 0 &&
      !merged.url
    ) {
      showToast.error("يرجى رفع صورة واحدة على الأقل");
      return;
    }
    if (merged.type === "YOUTUBE" && !merged.url) {
      showToast.error("يرجى إدخال رابط YouTube");
      return;
    }
    if (merged.type === "EXTERNAL_LINK" && !merged.externalUrl) {
      showToast.error("يرجى إدخال الرابط الخارجي");
      return;
    }

    setIsSaving(true);
    try {
      const method = answerId ? "PUT" : "POST";
      const endpoint = answerId ? `/api/answers/${answerId}` : "/api/answers";

      const submitData = {
        ...merged,
        unitId: selectedUnit || null,
        gradeId: selectedGrade || null,
        publishAt: merged.publishAt
          ? egyptWallClockDateToUTC(merged.publishAt)?.toISOString() ?? null
          : null,
      };

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submitData),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "فشل حفظ الإجابة");
      }

      if (overrides) {
        setFormData(merged);
      }
      setEditingAnswer(data);
      showToast.success(
        answerId ? "تم تحديث الإجابة بنجاح" : "تم إضافة الإجابة بنجاح",
      );

      if (!answerId && data?.id) {
        router.replace(`/admin/answers/${data.id}/edit`);
      }
    } catch (error: unknown) {
      showToast.error(error instanceof Error ? error.message : "حدث خطأ");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveAnswer();
  };

  const handlePublishNow = () =>
    saveAnswer({ status: "PUBLISHED", isVisible: true, publishAt: null });

  const handleUnpublish = () =>
    saveAnswer({ status: "DRAFT", publishAt: null });

  const handleCopyLink = async () => {
    const gradeSlug =
      editingAnswer?.grade?.slug ||
      editingAnswer?.lesson?.unit?.grade?.slug ||
      grades.find((g) => g.id === selectedGrade)?.slug;
    const unitSlug =
      editingAnswer?.unit?.slug ||
      editingAnswer?.lesson?.unit?.slug ||
      units.find((u) => u.id === selectedUnit)?.slug;

    if (!gradeSlug || !unitSlug) {
      showToast.error("احفظ الإجابة مع تحديد المرحلة والوحدة أولاً لنسخ الرابط");
      return;
    }

    const params = new URLSearchParams();
    params.set("grade", gradeSlug);
    params.set("unit", unitSlug);
    const url = `${window.location.origin}/answers?${params.toString()}`;

    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      showToast.success("تم نسخ رابط الإجابة بنجاح!");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast.error("فشل نسخ الرابط");
    }
  };

  const handleDeleteAnswer = async () => {
    if (!answerId || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/answers/${answerId}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "فشل حذف الإجابة");
      }
      showToast.success("تم حذف الإجابة بنجاح");
      router.push("/admin/answers");
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "حدث خطأ أثناء حذف الإجابة",
      );
      setIsDeleting(false);
    }
  };

  return {
    editingAnswer,
    grades,
    units,
    lessons,
    formData,
    setFormData,
    selectedGrade,
    selectedUnit,
    isLoading,
    isSaving,
    isDeleting,
    uploadProgress,
    copiedLink,
    getYouTubeEmbedUrl,
    handleGradeChange,
    handleUnitChange,
    handleFileUpload,
    handleRemovePdf,
    handleRemoveImage,
    handleSubmit,
    handlePublishNow,
    handleUnpublish,
    handleCopyLink,
    handleDeleteAnswer,
  };
}
