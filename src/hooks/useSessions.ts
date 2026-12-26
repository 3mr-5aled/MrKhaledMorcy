import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatForDateTimeInput, toUTC } from "@/lib/dateUtils";
import showToast from "@/lib/toast";
import { isHttpUrl } from "@/lib/urlSafety";
import type { Grade } from "@/types/entities";

export type { Grade };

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

export interface SessionFormState {
  title: string;
  slug: string;
  description: string;
  sessionLink: string;
  whatsappLink: string;
  sessionDateTime: string;
  durationMinutes: number;
  gradeId: string;
}

export type SessionStatusFilter = "all" | LiveSession["status"];

export const emptyForm: SessionFormState = {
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
      return "مباشرة الآن";
    case "Finished":
      return "انتهت";
  }
}

export function statusClass(status: LiveSession["status"]) {
  switch (status) {
    case "Upcoming":
      return "bg-[#FFC43D]/25 text-amber-950 border border-[#FFC43D]/45";
    case "Live":
      return "bg-[#06D6A0]/15 text-emerald-800 border border-[#06D6A0]/35";
    case "Finished":
      return "bg-gray-200/80 text-gray-600";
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
  const [editingSession, setEditingSession] = useState<LiveSession | null>(
    null,
  );
  const [formData, setFormData] = useState<SessionFormState>(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCodesLoading, setIsCodesLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [filterGrade, setFilterGrade] = useState("");
  const [statusFilter, setStatusFilter] = useState<SessionStatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [customCodeCount, setCustomCodeCount] = useState(10);
  const [deleteConfirm, setDeleteConfirm] = useState<LiveSession | null>(null);
  const [isDeletingSession, setIsDeletingSession] = useState(false);
  const [codeFilter, setCodeFilter] = useState<"all" | "redeemed" | "unused">(
    "all",
  );
  const [codeSearch, setCodeSearch] = useState("");
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [showDeleteCodesConfirm, setShowDeleteCodesConfirm] = useState(false);
  const [isDeletingCodes, setIsDeletingCodes] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingAttendance, setIsExportingAttendance] = useState(false);

  const codesAbortRef = useRef<AbortController | null>(null);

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

      const nextSessions: LiveSession[] = Array.isArray(sessionsData)
        ? sessionsData
        : [];
      setSessions(nextSessions);
      setGrades(Array.isArray(gradesData) ? gradesData : []);

      // Keep opened session studio synchronized with freshest server record
      setSelectedSession((current) => {
        if (!current) return null;
        return nextSessions.find((item) => item.id === current.id) ?? null;
      });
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
      codesAbortRef.current?.abort();
    };
  }, []);

  const gradeCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const session of sessions) {
      map.set(session.gradeId, (map.get(session.gradeId) ?? 0) + 1);
    }
    return map;
  }, [sessions]);

  const getGradeCount = useCallback(
    (gradeId: string) => gradeCountMap.get(gradeId) ?? 0,
    [gradeCountMap],
  );

  const gradeScopedSessions = useMemo(() => {
    if (!filterGrade) return sessions;
    return sessions.filter((session) => session.gradeId === filterGrade);
  }, [sessions, filterGrade]);

  const statusCounts = useMemo(() => {
    const counts = {
      all: gradeScopedSessions.length,
      Live: 0,
      Upcoming: 0,
      Finished: 0,
    };
    for (const session of gradeScopedSessions) {
      counts[session.status] += 1;
    }
    return counts;
  }, [gradeScopedSessions]);

  const filteredSessions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return gradeScopedSessions.filter((session) => {
      const matchesStatus =
        statusFilter === "all" || session.status === statusFilter;
      const matchesSearch =
        !query ||
        session.title.toLowerCase().includes(query) ||
        session.description?.toLowerCase().includes(query) ||
        session.slug?.toLowerCase().includes(query) ||
        session.grade.name.toLowerCase().includes(query);

      return matchesStatus && matchesSearch;
    });
  }, [gradeScopedSessions, statusFilter, searchQuery]);

  const filteredCodes = useMemo(() => {
    const query = codeSearch.trim().toLowerCase();
    return codes.filter((code) => {
      if (codeFilter === "redeemed" && !code.isRedeemed) return false;
      if (codeFilter === "unused" && code.isRedeemed) return false;
      if (query && !code.code.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [codes, codeFilter, codeSearch]);

  const closeSessionStudio = useCallback(() => {
    codesAbortRef.current?.abort();
    codesAbortRef.current = null;
    setSelectedSession(null);
    setCodes([]);
    setCodeAnalytics(null);
    setSelectedCodes([]);
    setCodeFilter("all");
    setCodeSearch("");
    setShowDeleteCodesConfirm(false);
    setIsCodesLoading(false);
  }, []);

  const selectGrade = useCallback(
    (gradeId: string) => {
      setFilterGrade(gradeId);
      closeSessionStudio();
    },
    [closeSessionStudio],
  );

  const resetForm = () => {
    setFormData(emptyForm);
    setEditingSession(null);
  };

  const openCreateForm = () => {
    setEditingSession(null);
    setFormData({
      ...emptyForm,
      gradeId: filterGrade || "",
    });
    setShowForm(true);
  };

  const openEditForm = (session: LiveSession) => {
    setEditingSession(session);
    setFormData({
      title: session.title,
      slug: session.slug === "SESSION" ? "" : session.slug || "",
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
    if (isSubmitting) return;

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

    setIsSubmitting(true);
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

      if (editingSession && selectedSession?.id === editingSession.id) {
        setSelectedSession(data);
      }

      setShowForm(false);
      resetForm();
      void fetchInitialData();
    } catch (error) {
      showToast.error(getErrorMessage(error, "حدث خطأ أثناء حفظ الحصة"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm || isDeletingSession) return;

    const targetId = deleteConfirm.id;
    setIsDeletingSession(true);
    try {
      const response = await fetch(`/api/sessions/${targetId}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("فشل حذف الحصة");

      showToast.success("تم حذف الحصة بنجاح");
      setDeleteConfirm(null);
      if (selectedSession?.id === targetId) {
        closeSessionStudio();
      }
      void fetchInitialData();
    } catch {
      showToast.error("حدث خطأ أثناء حذف الحصة");
    } finally {
      setIsDeletingSession(false);
    }
  };

  const loadCodes = useCallback(async (session: LiveSession) => {
    codesAbortRef.current?.abort();
    const controller = new AbortController();
    codesAbortRef.current = controller;

    setSelectedSession(session);
    setCodeAnalytics(session.analytics);
    setCodes([]);
    setIsCodesLoading(true);
    setSelectedCodes([]);
    setCodeFilter("all");
    setCodeSearch("");

    try {
      const response = await fetch(`/api/sessions/${session.id}/codes`, {
        signal: controller.signal,
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "حدث خطأ أثناء جلب الأكواد");
      }

      if (controller.signal.aborted) return;
      setCodes(Array.isArray(data.codes) ? data.codes : []);
      setCodeAnalytics(data.analytics ?? session.analytics);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      showToast.error(getErrorMessage(error, "حدث خطأ أثناء جلب الأكواد"));
    } finally {
      if (!controller.signal.aborted) {
        setIsCodesLoading(false);
      }
    }
  }, []);

  const toggleSelectCode = (id: string) => {
    setSelectedCodes((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleSelectAllCodes = () => {
    const filteredIds = filteredCodes.map((item) => item.id);
    const allSelected =
      filteredIds.length > 0 &&
      filteredIds.every((id) => selectedCodes.includes(id));

    if (allSelected) {
      setSelectedCodes((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedCodes((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const requestDeleteSelectedCodes = () => {
    if (selectedCodes.length === 0 || !selectedSession) return;
    setShowDeleteCodesConfirm(true);
  };

  const confirmDeleteSelectedCodes = async () => {
    if (selectedCodes.length === 0 || !selectedSession || isDeletingCodes) {
      return;
    }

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
      setShowDeleteCodesConfirm(false);
      showToast.success("تم حذف الأكواد المحددة بنجاح");
      void fetchInitialData();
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

    const safeCount = Math.min(500, Math.max(1, Math.floor(Number(count) || 0)));
    if (safeCount < 1) {
      showToast.error("أدخل عدد أكواد صحيح بين 1 و 500");
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch(`/api/sessions/${selectedSession.id}/codes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: safeCount }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "حدث خطأ أثناء إنشاء الأكواد");
      }

      setCodes(data.codes);
      setCodeAnalytics(data.analytics);
      showToast.success(`تم إنشاء ${safeCount} كود بنجاح`);
      void fetchInitialData();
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
    isSubmitting,
    isCodesLoading,
    isGenerating,
    filterGrade,
    setFilterGrade,
    selectGrade,
    statusFilter,
    setStatusFilter,
    statusCounts,
    getGradeCount,
    searchQuery,
    setSearchQuery,
    customCodeCount,
    setCustomCodeCount,
    deleteConfirm,
    setDeleteConfirm,
    isDeletingSession,
    codeFilter,
    setCodeFilter,
    codeSearch,
    setCodeSearch,
    selectedCodes,
    setSelectedCodes,
    showDeleteCodesConfirm,
    setShowDeleteCodesConfirm,
    isDeletingCodes,
    isExportingExcel,
    isPrinting,
    isExportingPdf,
    isExportingAttendance,
    filteredSessions,
    filteredCodes,
    closeSessionStudio,
    openCreateForm,
    openEditForm,
    handleSubmit,
    handleDelete,
    loadCodes,
    toggleSelectCode,
    toggleSelectAllCodes,
    requestDeleteSelectedCodes,
    confirmDeleteSelectedCodes,
    generateCodes,
    exportExcel,
    exportAttendanceSheet,
    printCards,
    exportPdf,
    fetchInitialData,
    resetForm,
  };
}
