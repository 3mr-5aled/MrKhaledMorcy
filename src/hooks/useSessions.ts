import { useCallback, useEffect, useState, useMemo } from "react";
import { formatForDateTimeInput, toUTC } from "@/lib/dateUtils";
import showToast from "@/lib/toast";
import { isHttpUrl } from "@/lib/urlSafety";

export interface Grade {
  id: string;
  name: string;
  stage: string;
}

export interface SessionAnalytics {
  totalGenerated: number;
  redeemedCodes: number;
  unusedCodes: number;
  attendanceRate: number;
}

export interface LiveSession {
  id: string;
  title: string;
  slug?: string;
  description?: string | null;
  sessionLink?: string;
  whatsappLink?: string | null;
  sessionDateTime: string;
  formattedSessionDateTime: string;
  durationMinutes: number;
  gradeId: string;
  grade: Grade;
  status: "Upcoming" | "Live" | "Finished";
  analytics: SessionAnalytics;
}

export interface SessionCode {
  id: string;
  code: string;
  isRedeemed: boolean;
  redeemedAt?: string | null;
  createdAt: string;
  attendance?: {
    enteredAt: string;
  } | null;
}

export interface ExportCodeRow {
  code: string;
  isRedeemed: boolean;
  redeemedAt: string;
  enteredAt: string;
}

export const emptyForm = {
  title: "",
  slug: "",
  description: "",
  sessionLink: "",
  whatsappLink: "",
  sessionDateTime: "",
  durationMinutes: 120,
  gradeId: "",
};

export function statusLabel(status: LiveSession["status"]) {
  switch (status) {
    case "Upcoming":
      return "قادمة";
    case "Live":
      return "مباشرة";
    case "Finished":
      return "انتهت";
  }
}

export function statusClass(status: LiveSession["status"]) {
  switch (status) {
    case "Upcoming":
      return "bg-[#FFC43D]/10 text-[#B7791F]";
    case "Live":
      return "bg-[#06D6A0]/10 text-[#047857]";
    case "Finished":
      return "bg-gray-100 text-gray-700";
  }
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function formatForInput(date: string) {
  return formatForDateTimeInput(date);
}

export function useSessions() {
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [codes, setCodes] = useState<SessionCode[]>([]);
  const [codeAnalytics, setCodeAnalytics] = useState<SessionAnalytics | null>(
    null,
  );
  const [selectedSession, setSelectedSession] = useState<LiveSession | null>(
    null,
  );
  const [editingSession, setEditingSession] = useState<LiveSession | null>(null);
  const [formData, setFormData] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isCodesLoading, setIsCodesLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [filterGrade, setFilterGrade] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [customCodeCount, setCustomCodeCount] = useState(10);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [codeFilter, setCodeFilter] = useState<"all" | "redeemed" | "unused">("all");
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [isDeletingCodes, setIsDeletingCodes] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingAttendance, setIsExportingAttendance] = useState(false);

  const fetchInitialData = useCallback(async () => {
    try {
      const [sessionsRes, gradesRes] = await Promise.all([
        fetch("/api/sessions"),
        fetch("/api/grades"),
      ]);
      if (!sessionsRes.ok || !gradesRes.ok) {
        throw new Error("Failed to fetch sessions");
      }
      const [sessionsData, gradesData] = await Promise.all([
        sessionsRes.json(),
        gradesRes.json(),
      ]);

      setSessions(Array.isArray(sessionsData) ? sessionsData : []);
      setGrades(Array.isArray(gradesData) ? gradesData : []);
    } catch {
      showToast.error("حدث خطأ أثناء جلب البيانات");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [sessionsRes, gradesRes] = await Promise.all([
          fetch("/api/sessions"),
          fetch("/api/grades"),
        ]);
        if (!sessionsRes.ok || !gradesRes.ok) {
          throw new Error("Failed to fetch sessions");
        }
        const [sessionsData, gradesData] = await Promise.all([
          sessionsRes.json(),
          gradesRes.json(),
        ]);
        if (!active) return;
        setSessions(Array.isArray(sessionsData) ? sessionsData : []);
        setGrades(Array.isArray(gradesData) ? gradesData : []);
      } catch {
        if (active) showToast.error("حدث خطأ أثناء جلب البيانات");
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const filteredSessions = useMemo(() => {
    return sessions.filter((session) => {
      const matchesGrade = !filterGrade || session.gradeId === filterGrade;
      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        session.title.toLowerCase().includes(query) ||
        session.description?.toLowerCase().includes(query);

      return matchesGrade && matchesSearch;
    });
  }, [sessions, filterGrade, searchQuery]);

  const filteredCodes = useMemo(() => {
    return codes.filter((code) => {
      if (codeFilter === "redeemed") return code.isRedeemed;
      if (codeFilter === "unused") return !code.isRedeemed;
      return true;
    });
  }, [codes, codeFilter]);

  const resetForm = () => {
    setFormData(emptyForm);
    setEditingSession(null);
  };

  const openCreateForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (session: LiveSession) => {
    setEditingSession(session);
    setFormData({
      title: session.title,
      slug: session.slug === "SESSION" ? "" : (session.slug || ""),
      description: session.description || "",
      sessionLink: session.sessionLink || "",
      whatsappLink: session.whatsappLink || "",
      sessionDateTime: formatForInput(session.sessionDateTime),
      durationMinutes: session.durationMinutes,
      gradeId: session.gradeId,
    });
    setShowForm(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!formData.title.trim()) {
      showToast.error("عنوان الحصة مطلوب");
      return;
    }

    if (!formData.sessionLink.trim()) {
      showToast.error("رابط الحصة مطلوب");
      return;
    }

    if (!formData.gradeId) {
      showToast.error("الصف الدراسي مطلوب");
      return;
    }

    if (!isHttpUrl(formData.sessionLink)) {
      showToast.error("رابط الحصة غير صالح (يجب أن يبدأ بـ https:// أو http://)");
      return;
    }

    if (formData.whatsappLink && formData.whatsappLink.trim()) {
      if (!isHttpUrl(formData.whatsappLink)) {
        showToast.error(
          "رابط مجموعة الواتساب غير صالح (يجب أن يبدأ بـ https:// أو http://)",
        );
        return;
      }
    }

    const utcDateTime = toUTC(formData.sessionDateTime);
    if (!utcDateTime || Number.isNaN(utcDateTime.getTime())) {
      showToast.error("ميعاد الحصة غير صالح");
      return;
    }

    const payload = {
      ...formData,
      description: formData.description || null,
      whatsappLink: formData.whatsappLink || null,
      durationMinutes: Number(formData.durationMinutes),
      sessionDateTime: utcDateTime.toISOString(),
    };

    try {
      const response = await fetch(
        editingSession ? `/api/sessions/${editingSession.id}` : "/api/sessions",
        {
          method: editingSession ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "حدث خطأ أثناء حفظ الحصة");
      }

      showToast.success(
        editingSession ? "تم تحديث الحصة بنجاح" : "تم إنشاء الحصة بنجاح",
      );
      setShowForm(false);
      resetForm();
      fetchInitialData();
    } catch (error) {
      showToast.error(getErrorMessage(error, "حدث خطأ أثناء حفظ الحصة"));
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;

    try {
      const response = await fetch(`/api/sessions/${deleteConfirm}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("فشل حذف الحصة");

      showToast.success("تم حذف الحصة بنجاح");
      setDeleteConfirm(null);
      if (selectedSession?.id === deleteConfirm) {
        setSelectedSession(null);
        setCodes([]);
      }
      fetchInitialData();
    } catch {
      showToast.error("حدث خطأ أثناء حذف الحصة");
    }
  };

  const loadCodes = async (session: LiveSession) => {
    setSelectedSession(session);
    setIsCodesLoading(true);
    setSelectedCodes([]);
    setCodeFilter("all");

    try {
      const response = await fetch(`/api/sessions/${session.id}/codes`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "حدث خطأ أثناء جلب الأكواد");
      }

      setCodes(data.codes);
      setCodeAnalytics(data.analytics);
    } catch (error) {
      showToast.error(getErrorMessage(error, "حدث خطأ أثناء جلب الأكواد"));
    } finally {
      setIsCodesLoading(false);
    }
  };

  const toggleSelectCode = (id: string) => {
    setSelectedCodes((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleSelectAllCodes = () => {
    const filteredIds = filteredCodes.map((item) => item.id);
    const allSelected = filteredIds.every((id) => selectedCodes.includes(id));

    if (allSelected) {
      setSelectedCodes((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedCodes((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const deleteSelectedCodes = async () => {
    if (selectedCodes.length === 0 || !selectedSession) return;
    if (!window.confirm(`هل أنت متأكد من حذف ${selectedCodes.length} كود؟`)) return;

    setIsDeletingCodes(true);
    try {
      const response = await fetch(`/api/sessions/${selectedSession.id}/codes`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codeIds: selectedCodes }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "حدث خطأ أثناء حذف الأكواد");
      }

      setCodes(data.codes);
      setCodeAnalytics(data.analytics);
      setSelectedCodes([]);
      showToast.success("تم حذف الأكواد المحددة بنجاح");
      fetchInitialData();
    } catch (error) {
      showToast.error(getErrorMessage(error, "حدث خطأ أثناء حذف الأكواد"));
    } finally {
      setIsDeletingCodes(false);
    }
  };

  const generateCodes = async (count: number) => {
    if (!selectedSession) {
      showToast.error("اختر الحصة أولاً");
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch(`/api/sessions/${selectedSession.id}/codes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "حدث خطأ أثناء إنشاء الأكواد");
      }

      setCodes(data.codes);
      setCodeAnalytics(data.analytics);
      showToast.success(`تم إنشاء ${count} كود بنجاح`);
      fetchInitialData();
    } catch (error) {
      showToast.error(getErrorMessage(error, "حدث خطأ أثناء إنشاء الأكواد"));
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadSessionWorkbook = async (
    format: "codes-xlsx" | "attendance-xlsx",
    filename: string,
  ) => {
    if (!selectedSession) return;
    const response = await fetch(
      `/api/sessions/${selectedSession.id}/export?format=${format}`,
    );
    if (!response.ok) {
      let message = "حدث خطأ أثناء التصدير";
      try {
        const data = await response.json();
        if (data?.error) message = data.error;
      } catch {
        // Ignore JSON parse errors on non-JSON error responses
      }
      throw new Error(message);
    }

    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  };

  const exportExcel = async () => {
    if (!selectedSession) return;

    setIsExportingExcel(true);
    try {
      await downloadSessionWorkbook(
        "codes-xlsx",
        `${selectedSession.title}-codes.xlsx`,
      );
    } catch (error) {
      showToast.error(getErrorMessage(error, "حدث خطأ أثناء التصدير"));
    } finally {
      setIsExportingExcel(false);
    }
  };

  const exportAttendanceSheet = async () => {
    if (!selectedSession) return;

    setIsExportingAttendance(true);
    try {
      await downloadSessionWorkbook(
        "attendance-xlsx",
        `${selectedSession.title}-attendance-sheet.xlsx`,
      );
    } catch (error) {
      showToast.error(getErrorMessage(error, "حدث خطأ أثناء التصدير"));
    } finally {
      setIsExportingAttendance(false);
    }
  };

  const printCards = () => {
    if (!selectedSession || isPrinting) return;
    setIsPrinting(true);
    window.open(`/admin/sessions/${selectedSession.id}/print`, "_blank");
    setTimeout(() => setIsPrinting(false), 1000);
  };

  const exportPdf = () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    printCards();
    showToast.success("استخدم أمر الطباعة واختر Save as PDF");
    setTimeout(() => setIsExportingPdf(false), 1000);
  };

  return {
    sessions,
    grades,
    codes,
    codeAnalytics,
    selectedSession,
    setSelectedSession,
    editingSession,
    setEditingSession,
    formData,
    setFormData,
    showForm,
    setShowForm,
    isLoading,
    isCodesLoading,
    isGenerating,
    filterGrade,
    setFilterGrade,
    searchQuery,
    setSearchQuery,
    customCodeCount,
    setCustomCodeCount,
    deleteConfirm,
    setDeleteConfirm,
    codeFilter,
    setCodeFilter,
    selectedCodes,
    setSelectedCodes,
    isDeletingCodes,
    isExportingExcel,
    isPrinting,
    isExportingPdf,
    isExportingAttendance,
    filteredSessions,
    filteredCodes,
    openCreateForm,
    openEditForm,
    handleSubmit,
    handleDelete,
    loadCodes,
    toggleSelectCode,
    toggleSelectAllCodes,
    deleteSelectedCodes,
    generateCodes,
    exportExcel,
    exportAttendanceSheet,
    printCards,
    exportPdf,
    fetchInitialData,
    resetForm,
  };
}
