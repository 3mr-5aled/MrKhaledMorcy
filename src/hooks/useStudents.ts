"use client";

import showToast from "@/lib/toast";
import type { Grade } from "@/types/entities";
import { useCallback, useEffect, useMemo, useState } from "react";

export type { Grade };

export interface Student {
  id: string;
  name: string;
  gradeId: string;
  studentGrade: number;
  testGrade: number;
  position: "FIRST" | "SECOND" | "THIRD" | "NONE";
  image: string | null;
  isVisible: boolean;
  createdAt: string;
  updatedAt: string;
  grade: {
    id: string;
    name: string;
    slug: string;
    stage: string;
    color: string | null;
  };
}

export interface StudentFormData {
  name: string;
  gradeId: string;
  studentGrade: number;
  testGrade: number;
  position: "FIRST" | "SECOND" | "THIRD" | "NONE";
  image: string;
  isVisible: boolean;
}

export type VisibilityFilter = "ALL" | "VISIBLE" | "HIDDEN";

const ITEMS_PER_PAGE = 10;

export const emptyForm: StudentFormData = {
  name: "",
  gradeId: "",
  studentGrade: 0,
  testGrade: 0,
  position: "NONE",
  image: "",
  isVisible: true,
};

const POSITION_WEIGHT: Record<Student["position"], number> = {
  FIRST: 1,
  SECOND: 2,
  THIRD: 3,
  NONE: 4,
};

export function getStudentScorePercent(
  student: Pick<Student, "studentGrade" | "testGrade">,
): number {
  if (!student.testGrade) return 0;
  return Math.round((student.studentGrade / student.testGrade) * 100);
}

export function sortLeaderboardStudents(list: Student[]): Student[] {
  return [...list].sort((a, b) => {
    const posDiff = POSITION_WEIGHT[a.position] - POSITION_WEIGHT[b.position];
    if (posDiff !== 0) return posDiff;
    const pctDiff = getStudentScorePercent(b) - getStudentScorePercent(a);
    if (pctDiff !== 0) return pctDiff;
    return a.name.localeCompare(b.name, "ar");
  });
}

async function fetchStudentsSnapshot(signal?: AbortSignal) {
  const [studentsResponse, gradesResponse] = await Promise.all([
    fetch("/api/students", { signal }),
    fetch("/api/grades", { signal }),
  ]);

  const studentsData = studentsResponse.ok
    ? await studentsResponse.json()
    : null;
  const gradesData = gradesResponse.ok ? await gradesResponse.json() : null;

  return {
    students: Array.isArray(studentsData)
      ? sortLeaderboardStudents(studentsData)
      : null,
    grades: Array.isArray(gradesData) ? (gradesData as Grade[]) : null,
  };
}

export function useStudents() {
  const [students, setStudents] = useState<Student[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    show: boolean;
    ids: string[];
  }>({ show: false, ids: [] });
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Filters & Pagination
  const [selectedGradeId, setSelectedGradeIdState] = useState("");
  const [searchQuery, setSearchQueryState] = useState("");
  const [visibilityFilter, setVisibilityFilterState] =
    useState<VisibilityFilter>("ALL");
  const [currentPage, setCurrentPage] = useState(1);

  // Form & Image Upload
  const [formData, setFormData] = useState<StudentFormData>(emptyForm);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [showImageEditor, setShowImageEditor] = useState(false);
  const [editingImageUrl, setEditingImageUrl] = useState<string>("");

  const setSelectedGradeId = useCallback((gradeId: string) => {
    setSelectedGradeIdState(gradeId);
    setCurrentPage(1);
  }, []);

  const setSearchQuery = useCallback((query: string) => {
    setSearchQueryState(query);
    setCurrentPage(1);
  }, []);

  const setVisibilityFilter = useCallback((filter: VisibilityFilter) => {
    setVisibilityFilterState(filter);
    setCurrentPage(1);
  }, []);

  const fetchData = useCallback(async () => {
    try {
      const snapshot = await fetchStudentsSnapshot();
      if (snapshot.students) setStudents(snapshot.students);
      if (snapshot.grades) setGrades(snapshot.grades);
    } catch (error) {
      console.error("Error fetching data:", error);
      showToast.error("حدث خطأ أثناء جلب البيانات");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const snapshot = await fetchStudentsSnapshot(controller.signal);
        if (controller.signal.aborted) return;
        if (snapshot.students) setStudents(snapshot.students);
        if (snapshot.grades) setGrades(snapshot.grades);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        console.error("Error fetching data:", error);
        showToast.error("حدث خطأ أثناء جلب البيانات");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, []);

  const selectedGrade = useMemo(
    () => grades.find((g) => g.id === selectedGradeId) ?? null,
    [grades, selectedGradeId],
  );

  const getGradeCount = useCallback(
    (gradeId: string) => students.filter((s) => s.gradeId === gradeId).length,
    [students],
  );

  const gradeScopedStudents = useMemo(
    () =>
      selectedGradeId
        ? students.filter((s) => s.gradeId === selectedGradeId)
        : students,
    [students, selectedGradeId],
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return gradeScopedStudents
      .filter((s) =>
        visibilityFilter === "ALL"
          ? true
          : visibilityFilter === "VISIBLE"
            ? s.isVisible
            : !s.isVisible,
      )
      .filter((s) =>
        !q
          ? true
          : s.name.toLowerCase().includes(q) ||
            s.grade.name.toLowerCase().includes(q),
      );
  }, [gradeScopedStudents, visibilityFilter, searchQuery]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredStudents.length / ITEMS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const paginatedStudents = useMemo(
    () =>
      filteredStudents.slice(
        (safePage - 1) * ITEMS_PER_PAGE,
        safePage * ITEMS_PER_PAGE,
      ),
    [filteredStudents, safePage],
  );

  const filteredIds = useMemo(
    () => filteredStudents.map((s) => s.id),
    [filteredStudents],
  );
  const allFilteredSelected =
    filteredIds.length > 0 &&
    filteredIds.every((id) => selectedStudents.includes(id));

  const visibleCount = useMemo(
    () => gradeScopedStudents.filter((s) => s.isVisible).length,
    [gradeScopedStudents],
  );
  const hiddenCount = gradeScopedStudents.length - visibleCount;

  const singleDeleteTarget = useMemo(
    () =>
      deleteConfirm.ids.length === 1
        ? students.find((s) => s.id === deleteConfirm.ids[0]) ?? null
        : null,
    [deleteConfirm.ids, students],
  );

  const openCreateModal = useCallback((defaultGradeId = "") => {
    setEditingStudent(null);
    setFormData({ ...emptyForm, gradeId: defaultGradeId });
    setImagePreview("");
    setShowModal(true);
  }, []);

  const closeModal = useCallback(() => {
    setShowModal(false);
    setEditingStudent(null);
    setImagePreview("");
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    e.target.value = "";
    const reader = new FileReader();
    reader.onload = (ev) => {
      setEditingImageUrl((ev.target?.result as string) || "");
      setShowImageEditor(true);
    };
    reader.readAsDataURL(file);
  };

  const handleImageEditorSave = async (blob: Blob) => {
    setUploadingImage(true);
    try {
      const uploadFormData = new FormData();
      uploadFormData.append("file", blob, "edited-image.jpg");
      uploadFormData.append("studentId", editingStudent?.id || "temp");

      const response = await fetch("/api/students/upload", {
        method: "POST",
        body: uploadFormData,
      });

      if (!response.ok) throw new Error("Upload failed");

      const data = await response.json();
      setFormData((prev) => ({ ...prev, image: data.path }));
      setImagePreview(data.path);
      setShowImageEditor(false);
      showToast.success("تم رفع الصورة بنجاح");
    } catch (error) {
      console.error("Error uploading image:", error);
      showToast.error("فشل رفع الصورة");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleClearImage = () => {
    setFormData((prev) => ({ ...prev, image: "" }));
    setImagePreview("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    if (
      !formData.name.trim() ||
      !formData.gradeId ||
      formData.studentGrade === undefined ||
      formData.testGrade === undefined ||
      formData.testGrade < 1
    ) {
      showToast.error("يرجى ملء جميع الحقول المطلوبة بشكل صحيح");
      return;
    }

    setIsSaving(true);
    try {
      const method = editingStudent ? "PUT" : "POST";
      const url = editingStudent
        ? `/api/students/${editingStudent.id}`
        : "/api/students";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          name: formData.name.trim(),
        }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.error || "حدث خطأ أثناء حفظ البيانات");
      }

      showToast.success(
        editingStudent ? "تم تحديث بيانات الطالب" : "تم إضافة الطالب بنجاح",
      );
      closeModal();
      await fetchData();
    } catch (error) {
      showToast.error(
        error instanceof Error ? error.message : "حدث خطأ أثناء الحفظ",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleVisibility = async (student: Student) => {
    if (togglingId === student.id) return;
    const nextVisible = !student.isVisible;
    setTogglingId(student.id);

    setStudents((prev) =>
      prev.map((s) =>
        s.id === student.id ? { ...s, isVisible: nextVisible } : s,
      ),
    );

    try {
      const response = await fetch(`/api/students/${student.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isVisible: nextVisible }),
      });

      if (!response.ok) throw new Error();

      showToast.success(
        nextVisible
          ? `تم إظهار «${student.name}» في المتصدرين`
          : `تم إخفاء «${student.name}» مؤقتاً`,
      );
    } catch {
      setStudents((prev) =>
        prev.map((s) =>
          s.id === student.id ? { ...s, isVisible: student.isVisible } : s,
        ),
      );
      showToast.error("فشل تحديث حالة الظهور");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (ids: string[]) => {
    if (ids.length === 0 || isDeleting) return;
    setIsDeleting(true);
    try {
      const deleteRequests = async () => {
        const responses = await Promise.all(
          ids.map((id) => fetch(`/api/students/${id}`, { method: "DELETE" })),
        );
        if (responses.some((res) => !res.ok)) {
          throw new Error("فشل حذف بعض الطلاب");
        }
      };

      await showToast.promise(deleteRequests(), {
        loading: "جاري الحذف...",
        success:
          ids.length === 1 ? "تم حذف الطالب بنجاح" : `تم حذف ${ids.length} طلاب`,
        error: "فشل حذف بعض الطلاب",
      });

      setSelectedStudents((prev) => prev.filter((id) => !ids.includes(id)));
      setDeleteConfirm({ show: false, ids: [] });
      await fetchData();
    } catch (error) {
      console.error("Delete error:", error);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleEdit = (student: Student) => {
    setEditingStudent(student);
    setFormData({
      name: student.name,
      gradeId: student.gradeId,
      studentGrade: student.studentGrade,
      testGrade: student.testGrade,
      position: student.position,
      image: student.image || "",
      isVisible: student.isVisible,
    });
    setImagePreview(student.image || "");
    setShowModal(true);
  };

  const handleSelectStudent = (id: string) => {
    setSelectedStudents((prev) =>
      prev.includes(id) ? prev.filter((sid) => sid !== id) : [...prev, id],
    );
  };

  const toggleSelectGroup = (ids: string[]) => {
    const allSelected =
      ids.length > 0 && ids.every((id) => selectedStudents.includes(id));
    if (allSelected) {
      setSelectedStudents((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedStudents((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  return {
    students,
    grades,
    loading,
    showModal,
    editingStudent,
    selectedStudents,
    deleteConfirm,
    setDeleteConfirm,
    isSaving,
    isDeleting,
    togglingId,
    selectedGradeId,
    setSelectedGradeId,
    selectedGrade,
    searchQuery,
    setSearchQuery,
    visibilityFilter,
    setVisibilityFilter,
    currentPage,
    setCurrentPage,
    totalPages,
    safePage,
    filteredStudents,
    paginatedStudents,
    filteredIds,
    allFilteredSelected,
    visibleCount,
    hiddenCount,
    singleDeleteTarget,
    getGradeCount,
    formData,
    setFormData,
    uploadingImage,
    imagePreview,
    showImageEditor,
    setShowImageEditor,
    editingImageUrl,
    openCreateModal,
    closeModal,
    handleFileSelect,
    handleImageEditorSave,
    handleClearImage,
    handleSubmit,
    handleToggleVisibility,
    handleDelete,
    handleEdit,
    handleSelectStudent,
    toggleSelectGroup,
  };
}
