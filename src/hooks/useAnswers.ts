"use client";

import { egyptWallClockDateToUTC, toEgyptTime } from "@/lib/dateUtils";
import showToast from "@/lib/toast";
import { toSafeYouTubeEmbedUrl } from "@/lib/urlSafety";
import type { Answer, AnswerFormData, Grade, Lesson, Unit } from "@/types/entities";
import { useEffect, useState } from "react";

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

export type PreviewState = {
  show: boolean;
  type: "PDF" | "IMAGE" | "YOUTUBE" | "DRIVE" | "EXTERNAL_LINK" | null;
  url: string;
  images: string[];
  title: string;
};

export type DeleteConfirmState = {
  show: boolean;
  id: string | null;
};

export type LightboxState = {
  show: boolean;
  imagePath: string;
};

export function useAnswers() {
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingAnswer, setEditingAnswer] = useState<Answer | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirmState>({
    show: false,
    id: null,
  });

  const [previewModal, setPreviewModal] = useState<PreviewState>({
    show: false,
    type: null,
    url: "",
    images: [],
    title: "",
  });

  const [imageLightbox, setImageLightbox] = useState<LightboxState>({
    show: false,
    imagePath: "",
  });

  const [formData, setFormData] = useState<AnswerFormData>(DEFAULT_FORM);
  const [selectedGrade, setSelectedGrade] = useState("");
  const [selectedUnit, setSelectedUnit] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);

  // Pagination and search
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<string>("");
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("");
  const itemsPerPage = 10;

  const getYouTubeEmbedUrl = (url: string) => toSafeYouTubeEmbedUrl(url) ?? "";

  const fetchData = async () => {
    try {
      const [answersRes, gradesRes] = await Promise.all([
        fetch("/api/answers"),
        fetch("/api/grades"),
      ]);

      if (!answersRes.ok || !gradesRes.ok) {
        throw new Error("Failed to fetch data");
      }

      const [answersData, gradesData] = await Promise.all([
        answersRes.json(),
        gradesRes.json(),
      ]);

      const safeAnswers = Array.isArray(answersData) ? answersData : [];
      setAnswers(safeAnswers);
      setGrades(Array.isArray(gradesData) ? gradesData : []);
      const maxPage = Math.max(1, Math.ceil(safeAnswers.length / itemsPerPage));
      setCurrentPage((prev) => Math.min(prev, maxPage));
    } catch {
      showToast.error("حدث خطأ أثناء جلب البيانات");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void (async () => {
      await fetchData();
    })();
  }, []);

  const handleGradeChange = async (gradeId: string) => {
    setSelectedGrade(gradeId);
    setSelectedUnit("");
    setFormData((prev) => ({ ...prev, lessonId: "" }));

    if (gradeId) {
      const res = await fetch(`/api/units?gradeId=${gradeId}`);
      const data = res.ok ? await res.json() : [];
      setUnits(Array.isArray(data) ? data : []);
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
      const msg =
        error instanceof Error ? error.message : "حدث خطأ أثناء رفع الملف";
      showToast.error(msg);
    } finally {
      if (progressInterval) {
        clearInterval(progressInterval);
      }
      setUploadProgress(0);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (formData.categoryType === "LESSON" && !formData.lessonId) {
      showToast.error("يرجى اختيار الدرس");
      return;
    }

    if (formData.type === "PDF" && !formData.url) {
      showToast.error("يرجى رفع ملف PDF أولاً");
      return;
    }
    if (
      formData.type === "IMAGE" &&
      formData.images.length === 0 &&
      !formData.url
    ) {
      showToast.error("يرجى رفع صورة واحدة على الأقل");
      return;
    }
    if (formData.type === "YOUTUBE" && !formData.url) {
      showToast.error("يرجى إدخال رابط YouTube");
      return;
    }
    if (formData.type === "EXTERNAL_LINK" && !formData.externalUrl) {
      showToast.error("يرجى إدخال الرابط الخارجي");
      return;
    }

    try {
      const method = editingAnswer ? "PUT" : "POST";
      const url = editingAnswer
        ? `/api/answers/${editingAnswer.id}`
        : "/api/answers";

      const submitData = {
        ...formData,
        unitId: selectedUnit || null,
        gradeId: selectedGrade || null,
        publishAt: formData.publishAt
          ? egyptWallClockDateToUTC(formData.publishAt)?.toISOString() ?? null
          : null,
      };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submitData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "فشل إنشاء/تحديث الإجابة");
      }

      showToast.success(
        editingAnswer ? "تم تحديث الإجابة بنجاح" : "تم إضافة الإجابة بنجاح",
      );
      setShowForm(false);
      setEditingAnswer(null);
      fetchData();
      resetForm();
    } catch (error: unknown) {
      showToast.error(error instanceof Error ? error.message : "حدث خطأ");
    }
  };

  const resetForm = () => {
    setFormData(DEFAULT_FORM);
    setSelectedGrade("");
    setSelectedUnit("");
  };

  const handleDelete = async (id: string) => {
    try {
      const deleteRequest = async () => {
        const res = await fetch(`/api/answers/${id}`, { method: "DELETE" });
        if (!res.ok) {
          throw new Error("فشل حذف الإجابة");
        }
      };

      await showToast.promise(deleteRequest(), {
        loading: "جاري الحذف...",
        success: "تم حذف الإجابة بنجاح",
        error: "فشل حذف الإجابة",
      });
      fetchData();
      setDeleteConfirm({ show: false, id: null });
    } catch (error) {
      console.error("Delete error:", error);
    }
  };

  const handleEdit = async (answer: Answer) => {
    setEditingAnswer(answer);

    const gradeId = answer.gradeId || answer.lesson?.unit?.gradeId;
    const unitId = answer.unitId || answer.lesson?.unitId;

    if (gradeId) {
      setSelectedGrade(gradeId);
      const unitsRes = await fetch(`/api/units?gradeId=${gradeId}`);
      const unitsData = await unitsRes.json();
      setUnits(unitsData);
    } else {
      setSelectedGrade("");
    }

    if (unitId) {
      setSelectedUnit(unitId);
      const lessonsRes = await fetch(`/api/lessons?unitId=${unitId}`);
      const lessonsData = await lessonsRes.json();
      setLessons(lessonsData);
    } else {
      setSelectedUnit("");
    }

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
    setShowForm(true);
  };

  const getFilteredAnswers = () => {
    return answers
      .filter((answer: Answer) => {
        const matchesSearch =
          answer.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          answer.description?.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesType = !filterType || answer.type === filterType;
        const matchesCategory =
          !filterCategory || answer.categoryType === filterCategory;
        const matchesStatus = !filterStatus || answer.status === filterStatus;
        return matchesSearch && matchesType && matchesCategory && matchesStatus;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  };

  const getPaginatedAnswers = () => {
    const filtered = getFilteredAnswers();
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filtered.slice(startIndex, startIndex + itemsPerPage);
  };

  return {
    answers,
    grades,
    units,
    lessons,
    isLoading,
    showForm,
    setShowForm,
    editingAnswer,
    setEditingAnswer,
    deleteConfirm,
    setDeleteConfirm,
    previewModal,
    setPreviewModal,
    imageLightbox,
    setImageLightbox,
    formData,
    setFormData,
    selectedGrade,
    setSelectedGrade,
    selectedUnit,
    setSelectedUnit,
    uploadProgress,
    currentPage,
    setCurrentPage,
    searchQuery,
    setSearchQuery,
    filterType,
    setFilterType,
    filterCategory,
    setFilterCategory,
    filterStatus,
    setFilterStatus,
    itemsPerPage,
    getYouTubeEmbedUrl,
    fetchData,
    handleGradeChange,
    handleUnitChange,
    handleFileUpload,
    handleSubmit,
    resetForm,
    handleDelete,
    handleEdit,
    getFilteredAnswers,
    getPaginatedAnswers,
  };
}
