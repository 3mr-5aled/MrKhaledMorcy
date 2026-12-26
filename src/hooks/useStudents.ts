import { useEffect, useState } from "react";
import showToast from "@/lib/toast";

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

export interface Grade {
  id: string;
  name: string;
  slug: string;
  stage: string;
  color: string | null;
  order: number;
}

export const emptyForm = {
  name: "",
  gradeId: "",
  studentGrade: 0,
  testGrade: 0,
  position: "NONE" as "FIRST" | "SECOND" | "THIRD" | "NONE",
  image: "",
  isVisible: true,
};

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

  const [formData, setFormData] = useState(emptyForm);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [showImageEditor, setShowImageEditor] = useState(false);
  const [editingImageUrl, setEditingImageUrl] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const studentsPerPage = 10;

  const fetchData = async () => {
    try {
      const [studentsResponse, gradesResponse] = await Promise.all([
        fetch("/api/students"),
        fetch("/api/grades"),
      ]);

      if (studentsResponse.ok) {
        const studentsData = await studentsResponse.json();
        const safeStudents = Array.isArray(studentsData) ? studentsData : [];
        const sorted = [...safeStudents].sort(
          (a: Student, b: Student) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
        setStudents(sorted);
        const maxPage = Math.max(1, Math.ceil(sorted.length / studentsPerPage));
        setCurrentPage((prev) => Math.min(prev, maxPage));
      }

      if (gradesResponse.ok) {
        const gradesData = await gradesResponse.json();
        setGrades(Array.isArray(gradesData) ? gradesData : []);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      showToast.error("حدث خطأ أثناء جلب البيانات");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void (async () => {
      await fetchData();
    })();
  }, []);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      setEditingImageUrl(e.target?.result as string);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      !formData.name ||
      !formData.gradeId ||
      formData.studentGrade === undefined ||
      formData.testGrade === undefined ||
      formData.testGrade < 1
    ) {
      showToast.error("يرجى ملء جميع الحقول المطلوبة بشكل صحيح");
      return;
    }

    try {
      const method = editingStudent ? "PUT" : "POST";
      const url = editingStudent
        ? `/api/students/${editingStudent.id}`
        : "/api/students";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error();

      showToast.success(
        editingStudent ? "تم تحديث بيانات الطالب" : "تم إضافة الطالب",
      );
      setShowModal(false);
      setEditingStudent(null);
      setFormData(emptyForm);
      setImagePreview("");
      fetchData();
    } catch (error) {
      console.error("Error saving student:", error);
      showToast.error("حدث خطأ");
    }
  };

  const handleDelete = async (ids: string[]) => {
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
        success: `تم حذف ${ids.length} طالب`,
        error: "فشل حذف بعض الطلاب",
      });

      fetchData();
      setSelectedStudents([]);
      setDeleteConfirm({ show: false, ids: [] });
    } catch (error) {
      console.error("Delete error:", error);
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

  const handleSelectAll = () => {
    if (selectedStudents.length === students.length) {
      setSelectedStudents([]);
    } else {
      setSelectedStudents(students.map((s) => s.id));
    }
  };

  const handleSelectStudent = (id: string) => {
    setSelectedStudents((prev) =>
      prev.includes(id) ? prev.filter((sid) => sid !== id) : [...prev, id],
    );
  };

  const indexOfLastStudent = currentPage * studentsPerPage;
  const indexOfFirstStudent = indexOfLastStudent - studentsPerPage;
  const currentStudents = students.slice(
    indexOfFirstStudent,
    indexOfLastStudent,
  );
  const totalPages = Math.ceil(students.length / studentsPerPage);

  const handlePageChange = (pageNumber: number) => {
    setCurrentPage(pageNumber);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return {
    students,
    grades,
    loading,
    showModal,
    setShowModal,
    editingStudent,
    setEditingStudent,
    selectedStudents,
    setSelectedStudents,
    deleteConfirm,
    setDeleteConfirm,
    formData,
    setFormData,
    uploadingImage,
    imagePreview,
    setImagePreview,
    showImageEditor,
    setShowImageEditor,
    editingImageUrl,
    setEditingImageUrl,
    currentPage,
    setCurrentPage,
    currentStudents,
    totalPages,
    handlePageChange,
    handleFileSelect,
    handleImageEditorSave,
    handleSubmit,
    handleDelete,
    handleEdit,
    handleSelectAll,
    handleSelectStudent,
    fetchData,
  };
}
