import { useEffect, useState } from "react";
import { egyptWallClockDateToUTC, toEgyptTime } from "@/lib/dateUtils";
import showToast from "@/lib/toast";
import { isSafeGoogleFormUrl } from "@/lib/urlSafety";

export interface QuizFormData {
  title: string;
  description: string;
  googleFormUrl: string;
  lessonId: string;
  unitId: string;
  gradeId: string;
  categoryType: "LESSON" | "UNIT_EXERCISE" | "EXAM" | "OTHER";
  customTitle: string;
  duration: number | null;
  order: number;
  publishAt: Date | null;
  status: "DRAFT" | "SCHEDULED" | "PUBLISHED";
  isVisible: boolean;
}

const emptyForm: QuizFormData = {
  title: "",
  description: "",
  googleFormUrl: "",
  lessonId: "",
  unitId: "",
  gradeId: "",
  categoryType: "LESSON",
  customTitle: "",
  duration: null,
  order: 0,
  publishAt: null,
  status: "DRAFT",
  isVisible: true,
};

export function useQuizzes() {
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [lessons, setLessons] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<any>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    show: boolean;
    id: string | null;
  }>({ show: false, id: null });

  const [formData, setFormData] = useState<QuizFormData>(emptyForm);
  const [selectedGrade, setSelectedGrade] = useState("");
  const [selectedUnit, setSelectedUnit] = useState("");

  // Pagination and search
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [filterMode, setFilterMode] = useState<string>("");
  const itemsPerPage = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterCategory, filterStatus, filterMode]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [quizzesRes, gradesRes] = await Promise.all([
        fetch("/api/quizzes"),
        fetch("/api/grades"),
      ]);

      if (!quizzesRes.ok || !gradesRes.ok) {
        throw new Error("Failed to fetch data");
      }

      const [quizzesData, gradesData] = await Promise.all([
        quizzesRes.json(),
        gradesRes.json(),
      ]);

      const safeQuizzes = Array.isArray(quizzesData) ? quizzesData : [];
      setQuizzes(safeQuizzes);
      setGrades(Array.isArray(gradesData) ? gradesData : []);
      const maxPage = Math.max(1, Math.ceil(safeQuizzes.length / itemsPerPage));
      setCurrentPage((prev) => Math.min(prev, maxPage));
    } catch {
      showToast.error("حدث خطأ أثناء جلب البيانات");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGradeChange = async (gradeId: string) => {
    setSelectedGrade(gradeId);
    setSelectedUnit("");
    setFormData((prev) => ({
      ...prev,
      lessonId: "",
      unitId: "",
      gradeId: gradeId || "",
    }));

    if (!gradeId) {
      setUnits([]);
      setLessons([]);
      return;
    }

    try {
      const res = await fetch(`/api/units?gradeId=${gradeId}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setUnits(Array.isArray(data) ? data : []);
      setLessons([]);
    } catch {
      showToast.error("حدث خطأ أثناء جلب الوحدات");
    }
  };

  const handleUnitChange = async (unitId: string) => {
    setSelectedUnit(unitId);
    setFormData((prev) => ({ ...prev, lessonId: "", unitId: unitId || "" }));

    if (!unitId) {
      setLessons([]);
      return;
    }

    try {
      const res = await fetch(`/api/lessons?unitId=${unitId}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setLessons(Array.isArray(data) ? data : []);
    } catch {
      showToast.error("حدث خطأ أثناء جلب الدروس");
    }
  };

  const resetForm = () => {
    setFormData(emptyForm);
    setSelectedGrade("");
    setSelectedUnit("");
    setUnits([]);
    setLessons([]);
    setEditingQuiz(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      showToast.error("العنوان مطلوب");
      return;
    }

    if (!formData.googleFormUrl.trim()) {
      showToast.error("رابط Google Form مطلوب");
      return;
    }

    if (!isSafeGoogleFormUrl(formData.googleFormUrl)) {
      showToast.error(
        "رابط Google Form غير صالح (يجب أن يبدأ بـ https://docs.google.com/forms/...)",
      );
      return;
    }

    if (!formData.lessonId && !formData.unitId && !formData.gradeId) {
      showToast.error("يجب تحديد درس أو وحدة على الأقل");
      return;
    }

    const submitData = {
      ...formData,
      mode: "GOOGLE_FORM" as const,
      lessonId: formData.lessonId || null,
      unitId: formData.unitId || null,
      gradeId: formData.gradeId || null,
      customTitle:
        formData.categoryType === "OTHER" ? formData.customTitle : null,
      publishAt: formData.publishAt
        ? egyptWallClockDateToUTC(formData.publishAt)?.toISOString() ?? null
        : null,
    };

    try {
      const url = editingQuiz
        ? `/api/quizzes/${editingQuiz.id}`
        : "/api/quizzes";
      const method = editingQuiz ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submitData),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "حدث خطأ");
      }

      showToast.success(
        editingQuiz ? "تم تحديث الاختبار بنجاح" : "تم إنشاء الاختبار بنجاح",
      );
      setShowForm(false);
      resetForm();
      fetchData();
    } catch (error: any) {
      showToast.error(error.message || "حدث خطأ أثناء حفظ الاختبار");
    }
  };

  const handleEdit = async (quiz: any) => {
    setEditingQuiz(quiz);

    if (quiz.lessonId && quiz.lesson) {
      const gradeId = quiz.lesson.unit.gradeId;
      const unitId = quiz.lesson.unitId;

      setSelectedGrade(gradeId);
      const unitsRes = await fetch(`/api/units?gradeId=${gradeId}`);
      const unitsData = await unitsRes.json();
      setUnits(unitsData);

      setSelectedUnit(unitId);
      const lessonsRes = await fetch(`/api/lessons?unitId=${unitId}`);
      const lessonsData = await lessonsRes.json();
      setLessons(lessonsData);
    } else if (quiz.unitId && quiz.unit) {
      const gradeId = quiz.unit.gradeId;
      const unitId = quiz.unitId;

      setSelectedGrade(gradeId);
      const unitsRes = await fetch(`/api/units?gradeId=${gradeId}`);
      const unitsData = await unitsRes.json();
      setUnits(unitsData);

      setSelectedUnit(unitId);
      const lessonsRes = await fetch(`/api/lessons?unitId=${unitId}`);
      const lessonsData = await lessonsRes.json();
      setLessons(lessonsData);
    } else if (quiz.gradeId && quiz.grade) {
      setSelectedGrade(quiz.gradeId);
      const unitsRes = await fetch(`/api/units?gradeId=${quiz.gradeId}`);
      const unitsData = await unitsRes.json();
      setUnits(unitsData);
    }

    setFormData({
      title: quiz.title,
      description: quiz.description || "",
      googleFormUrl: quiz.googleFormUrl || "",
      lessonId: quiz.lessonId || "",
      unitId: quiz.unitId || "",
      gradeId: quiz.gradeId || "",
      categoryType: quiz.categoryType,
      customTitle: quiz.customTitle || "",
      duration: quiz.duration,
      order: quiz.order,
      publishAt: quiz.publishAt ? toEgyptTime(quiz.publishAt) : null,
      status: quiz.status,
      isVisible: quiz.isVisible,
    });
    setShowForm(true);
  };

  const handleDelete = async () => {
    if (!deleteConfirm.id) return;

    try {
      const res = await fetch(`/api/quizzes/${deleteConfirm.id}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("فشل الحذف");

      showToast.success("تم حذف الاختبار بنجاح");
      setDeleteConfirm({ show: false, id: null });
      fetchData();
    } catch (error) {
      showToast.error("حدث خطأ أثناء حذف الاختبار");
    }
  };

  const handleShare = (quizId: string) => {
    const url = `${window.location.origin}/quizzes/${quizId}`;

    if (navigator.share) {
      navigator
        .share({
          title: "اختبار",
          text: "شارك هذا الاختبار مع الطلاب",
          url: url,
        })
        .catch(() => {
          copyToClipboard(url);
        });
    } else {
      copyToClipboard(url);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(
      () => {
        showToast.success("تم نسخ رابط الاختبار بنجاح!");
      },
      () => {
        showToast.error("فشل نسخ الرابط");
      },
    );
  };

  const handleCopyLink = (quizId: string) => {
    const url = `${window.location.origin}/quizzes/${quizId}`;
    copyToClipboard(url);
  };

  const handleTogglePublish = async (quiz: {
    id: string;
    status: string;
    isVisible: boolean;
  }) => {
    const isPublished = quiz.status === "PUBLISHED" && quiz.isVisible;
    try {
      const res = await fetch(`/api/quizzes/${quiz.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isPublished
            ? { status: "DRAFT", publishAt: null }
            : { status: "PUBLISHED", isVisible: true, publishAt: null },
        ),
      });
      if (!res.ok) throw new Error();
      showToast.success(
        isPublished
          ? "تم إيقاف نشر الاختبار وتحويله لمسودة"
          : "تم نشر الاختبار بنجاح وهو متاح الآن للطلاب!",
      );
      fetchData();
    } catch {
      showToast.error("حدث خطأ أثناء تحديث حالة النشر");
    }
  };

  const getFilteredQuizzes = () => {
    return quizzes
      .filter((quiz: any) => {
        const matchesSearch =
          quiz.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          quiz.description?.toLowerCase().includes(searchQuery.toLowerCase());

        const matchesCategory =
          !filterCategory || quiz.categoryType === filterCategory;
        const matchesStatus = !filterStatus || quiz.status === filterStatus;
        const matchesMode =
          !filterMode || (quiz.mode || "GOOGLE_FORM") === filterMode;

        return matchesSearch && matchesCategory && matchesStatus && matchesMode;
      })
      .sort(
        (a: any, b: any) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  };

  const totalPages = Math.ceil(getFilteredQuizzes().length / itemsPerPage);
  const paginatedQuizzes = getFilteredQuizzes().slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage,
  );

  return {
    quizzes,
    grades,
    units,
    lessons,
    isLoading,
    showForm,
    setShowForm,
    editingQuiz,
    deleteConfirm,
    setDeleteConfirm,
    formData,
    setFormData,
    selectedGrade,
    setSelectedGrade,
    selectedUnit,
    setSelectedUnit,
    currentPage,
    setCurrentPage,
    searchQuery,
    setSearchQuery,
    filterCategory,
    setFilterCategory,
    filterStatus,
    setFilterStatus,
    filterMode,
    setFilterMode,
    itemsPerPage,
    fetchData,
    handleGradeChange,
    handleUnitChange,
    resetForm,
    handleSubmit,
    handleEdit,
    handleDelete,
    handleShare,
    handleCopyLink,
    handleTogglePublish,
    getFilteredQuizzes,
    totalPages,
    paginatedQuizzes,
  };
}
