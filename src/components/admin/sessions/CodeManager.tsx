"use client";

import {
  LiveSession,
  SessionAnalytics,
  SessionCode,
} from "@/hooks/useSessions";
import { formatEgyptDate } from "@/lib/dateUtils";
import showToast from "@/lib/toast";
import { toSafeHref } from "@/lib/urlSafety";
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  KeyRound,
  Link2,
  Loader2,
  MessageCircle,
  Pencil,
  Printer,
  Search,
  Sparkles,
  Tag,
  Ticket,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";

interface CodeManagerProps {
  selectedSession: LiveSession;
  codeAnalytics: SessionAnalytics | null;
  isGenerating: boolean;
  isCodesLoading: boolean;
  customCodeCount: number;
  setCustomCodeCount: (val: number) => void;
  generateCodes: (count: number) => void;
  printCards: () => void;
  exportPdf: () => void;
  exportExcel: () => void;
  exportAttendanceSheet: () => void;
  codes: SessionCode[];
  filteredCodes: SessionCode[];
  codeFilter: "all" | "redeemed" | "unused";
  setCodeFilter: (filter: "all" | "redeemed" | "unused") => void;
  codeSearch: string;
  setCodeSearch: (value: string) => void;
  selectedCodes: string[];
  toggleSelectCode: (id: string) => void;
  toggleSelectAllCodes: () => void;
  requestDeleteSelectedCodes: () => void;
  isDeletingCodes: boolean;
  isPrinting: boolean;
  isExportingExcel: boolean;
  isExportingPdf: boolean;
  isExportingAttendance: boolean;
  onBack: () => void;
  onEdit: (session: LiveSession) => void;
  onDelete: (session: LiveSession) => void;
}

function SessionStatusBadge({ status }: { status: LiveSession["status"] }) {
  if (status === "Live") {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-[#06D6A0]/15 text-emerald-800 border border-[#06D6A0]/35">
        <span className="w-2 h-2 rounded-full bg-[#06D6A0] animate-pulse" />
        مباشرة الآن
      </span>
    );
  }
  if (status === "Upcoming") {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-[#FFC43D]/25 text-amber-950 border border-[#FFC43D]/45">
        <Clock className="w-3.5 h-3.5" />
        قادمة
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-gray-200/80 text-gray-600">
      انتهت
    </span>
  );
}

export default function CodeManager({
  selectedSession,
  codeAnalytics,
  isGenerating,
  isCodesLoading,
  customCodeCount,
  setCustomCodeCount,
  generateCodes,
  printCards,
  exportPdf,
  exportExcel,
  exportAttendanceSheet,
  codes,
  filteredCodes,
  codeFilter,
  setCodeFilter,
  codeSearch,
  setCodeSearch,
  selectedCodes,
  toggleSelectCode,
  toggleSelectAllCodes,
  requestDeleteSelectedCodes,
  isDeletingCodes,
  isPrinting,
  isExportingExcel,
  isExportingPdf,
  isExportingAttendance,
  onBack,
  onEdit,
  onDelete,
}: CodeManagerProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const analytics = codeAnalytics ?? selectedSession.analytics;
  const unusedCount = useMemo(
    () => codes.filter((c) => !c.isRedeemed).length,
    [codes],
  );
  const redeemedCount = codes.length - unusedCount;

  const serialById = useMemo(() => {
    const map = new Map<string, number>();
    codes.forEach((code, idx) => map.set(code.id, idx + 1));
    return map;
  }, [codes]);

  const customSlug =
    selectedSession.slug && selectedSession.slug !== "SESSION"
      ? selectedSession.slug
      : null;

  const safeSessionLink = selectedSession.sessionLink
    ? toSafeHref(selectedSession.sessionLink)
    : null;
  const safeWhatsappLink = selectedSession.whatsappLink
    ? toSafeHref(selectedSession.whatsappLink)
    : null;

  const anyExportBusy =
    isPrinting || isExportingExcel || isExportingPdf || isExportingAttendance;

  const copyText = async (value: string, key: string, toastMessage: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      showToast.success(toastMessage);
      setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1500);
    } catch {
      showToast.error("تعذر النسخ، يرجى النسخ يدوياً");
    }
  };

  const copyCheckInPageLink = () => {
    const url = `${window.location.origin}/sessions`;
    void copyText(url, "checkin-page", "تم نسخ رابط صفحة دخول الحصص");
  };

  const copyDirectCodeLink = (code: string) => {
    const url = `${window.location.origin}/sessions?code=${encodeURIComponent(code)}`;
    void copyText(url, `link-${code}`, "تم نسخ رابط الدخول المباشر بالكود");
  };

  const allFilteredSelected =
    filteredCodes.length > 0 &&
    filteredCodes.every((c) => selectedCodes.includes(c.id));

  return (
    <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-6">
      {/* Top Studio Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-gray-100">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            className="mt-0.5 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300 text-xs font-extrabold transition-colors flex-shrink-0"
            title="الرجوع لقائمة الحصص"
          >
            <ArrowRight className="w-4 h-4" />
            <span className="hidden sm:inline">رجوع</span>
          </button>

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-extrabold text-[#1A1A1A] break-words">
                {selectedSession.title}
              </h2>
              <SessionStatusBadge status={selectedSession.status} />
              {customSlug && (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold font-mono bg-[#1B9AAA]/10 text-[#1B9AAA] border border-[#1B9AAA]/20"
                  dir="ltr"
                >
                  <Tag className="w-3 h-3" />
                  {customSlug}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-gray-500">
              <span className="inline-flex items-center gap-1.5 text-gray-700 font-bold">
                <span
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{
                    backgroundColor: selectedSession.grade.color || "#1B9AAA",
                  }}
                />
                {selectedSession.grade.name}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#1B9AAA]" />
                {selectedSession.formattedSessionDateTime}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#1B9AAA]" />
                {selectedSession.durationMinutes} دقيقة
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => onEdit(selectedSession)}
            className="px-3.5 py-2 rounded-xl bg-[#1B9AAA]/12 text-[#1B9AAA] hover:bg-[#1B9AAA]/20 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>تعديل الحصة</span>
          </button>
          <button
            type="button"
            onClick={() => onDelete(selectedSession)}
            className="px-3.5 py-2 rounded-xl bg-[#EF476F]/12 text-[#EF476F] hover:bg-[#EF476F]/20 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>حذف</span>
          </button>
        </div>
      </div>

      {/* Session Description & Links Overview */}
      <div className="space-y-3">
        {selectedSession.description && (
          <div className="p-4 rounded-2xl bg-gray-50/80 border border-gray-200/70 text-sm text-gray-700 leading-relaxed whitespace-pre-line">
            {selectedSession.description}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Broadcast Link */}
          <div className="p-3.5 rounded-2xl bg-gray-50/80 border border-gray-200/80 flex items-center justify-between gap-2.5 min-w-0">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-gray-500 mb-0.5">
                <Video className="w-3.5 h-3.5 text-[#1B9AAA]" />
                <span>رابط البث المباشر</span>
              </div>
              {selectedSession.sessionLink ? (
                <p
                  className="text-xs font-semibold text-[#1A1A1A] truncate"
                  dir="ltr"
                  title={selectedSession.sessionLink}
                >
                  {selectedSession.sessionLink}
                </p>
              ) : (
                <p className="text-xs text-gray-400">غير متوفر</p>
              )}
            </div>
            {selectedSession.sessionLink && (
              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      selectedSession.sessionLink || "",
                      "session-link",
                      "تم نسخ رابط البث",
                    )
                  }
                  className="p-2 rounded-xl bg-white border border-gray-200 text-gray-600 hover:text-[#1B9AAA] hover:border-[#1B9AAA]/40 transition-colors"
                  title="نسخ رابط البث"
                >
                  {copiedKey === "session-link" ? (
                    <Check className="w-3.5 h-3.5 text-[#06D6A0]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                {safeSessionLink && (
                  <a
                    href={safeSessionLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-xl bg-white border border-gray-200 text-gray-600 hover:text-[#1B9AAA] hover:border-[#1B9AAA]/40 transition-colors"
                    title="فتح رابط البث"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* WhatsApp Group Link */}
          <div className="p-3.5 rounded-2xl bg-gray-50/80 border border-gray-200/80 flex items-center justify-between gap-2.5 min-w-0">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-gray-500 mb-0.5">
                <MessageCircle className="w-3.5 h-3.5 text-[#06D6A0]" />
                <span>مجموعة الواتساب</span>
              </div>
              {selectedSession.whatsappLink ? (
                <p
                  className="text-xs font-semibold text-[#1A1A1A] truncate"
                  dir="ltr"
                  title={selectedSession.whatsappLink}
                >
                  {selectedSession.whatsappLink}
                </p>
              ) : (
                <p className="text-xs text-gray-400">غير مضاف لهذه الحصة</p>
              )}
            </div>
            {selectedSession.whatsappLink && (
              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      selectedSession.whatsappLink || "",
                      "whatsapp-link",
                      "تم نسخ رابط مجموعة الواتساب",
                    )
                  }
                  className="p-2 rounded-xl bg-white border border-gray-200 text-gray-600 hover:text-[#06D6A0] hover:border-[#06D6A0]/40 transition-colors"
                  title="نسخ رابط الواتساب"
                >
                  {copiedKey === "whatsapp-link" ? (
                    <Check className="w-3.5 h-3.5 text-[#06D6A0]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                {safeWhatsappLink && (
                  <a
                    href={safeWhatsappLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-xl bg-white border border-gray-200 text-gray-600 hover:text-[#06D6A0] hover:border-[#06D6A0]/40 transition-colors"
                    title="فتح مجموعة الواتساب"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Student Check-in Page Link */}
          <div className="p-3.5 rounded-2xl bg-[#1B9AAA]/[0.04] border border-[#1B9AAA]/20 flex items-center justify-between gap-2.5 min-w-0">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#1B9AAA] mb-0.5">
                <Link2 className="w-3.5 h-3.5" />
                <span>بوابة دخول الطلاب</span>
              </div>
              <p className="text-xs font-semibold text-gray-600 truncate" dir="ltr">
                /sessions
              </p>
            </div>
            <button
              type="button"
              onClick={copyCheckInPageLink}
              className="px-2.5 py-2 rounded-xl bg-white border border-[#1B9AAA]/25 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors flex-shrink-0"
              title="نسخ رابط صفحة الحصص للطلاب"
            >
              {copiedKey === "checkin-page" ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>تم النسخ</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 4 Analytics KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80">
          <div className="flex items-center justify-between text-xs font-bold text-gray-500 mb-1">
            <span>إجمالي الأكواد</span>
            <Ticket className="w-4 h-4 text-gray-400" />
          </div>
          <p className="text-2xl font-extrabold text-[#1A1A1A]">
            {analytics.totalGenerated}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#06D6A0]/10 border border-[#06D6A0]/30">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-800 mb-1">
            <span>الأكواد المستخدمة</span>
            <Users className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-800">
            {analytics.redeemedCodes}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#FFC43D]/20 border border-[#FFC43D]/40">
          <div className="flex items-center justify-between text-xs font-bold text-amber-950 mb-1">
            <span>الأكواد المتبقية</span>
            <KeyRound className="w-4 h-4 text-amber-800" />
          </div>
          <p className="text-2xl font-extrabold text-amber-950">
            {analytics.unusedCodes}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#1B9AAA]/10 border border-[#1B9AAA]/25 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-[#1B9AAA]">
            <span>نسبة الحضور</span>
            <span className="text-base font-extrabold">
              {analytics.attendanceRate}%
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-white/90 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] transition-all duration-300"
              style={{ width: `${Math.min(100, analytics.attendanceRate)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Code Generation + Print & Export Action Deck */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Generate Codes Card */}
        <div className="p-4 rounded-2xl bg-gray-50/80 border border-gray-200/80 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#1A1A1A] inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#1B9AAA]" />
              <span>توليد أكواد دخول جديدة</span>
            </h3>
            <span className="text-[11px] font-semibold text-gray-500">
              حتى 500 كود بالمرة
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[10, 20, 50].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => generateCodes(count)}
                disabled={isGenerating || isCodesLoading}
                className="px-3.5 py-2 rounded-xl bg-white border border-[#1B9AAA]/30 text-[#1B9AAA] text-xs font-extrabold hover:bg-[#1B9AAA] hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                +{count} كود
              </button>
            ))}

            <div className="flex items-center gap-2 flex-1 min-w-[175px]">
              <input
                type="number"
                min={1}
                max={500}
                value={customCodeCount}
                onChange={(event) =>
                  setCustomCodeCount(Number(event.target.value))
                }
                disabled={isGenerating || isCodesLoading}
                aria-label="عدد الأكواد المطلوب توليدها"
                className="w-24 px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-center focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => generateCodes(customCodeCount)}
                disabled={isGenerating || isCodesLoading}
                className="flex-1 px-4 py-2 rounded-xl bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white text-xs font-extrabold hover:shadow-md transition-all disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>جاري التوليد...</span>
                  </>
                ) : (
                  <span>توليد</span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Print & Export Card */}
        <div className="p-4 rounded-2xl bg-gray-50/80 border border-gray-200/80 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#1A1A1A] inline-flex items-center gap-1.5">
              <Printer className="w-4 h-4 text-[#1B9AAA]" />
              <span>الطباعة وتصدير الكشوفات</span>
            </h3>
            <span className="text-[11px] font-semibold text-gray-500">
              كروت QR + Excel
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={printCards}
              disabled={anyExportBusy || codes.length === 0}
              className="px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-700 text-xs font-extrabold hover:border-[#1B9AAA]/40 hover:text-[#1B9AAA] transition-colors disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isPrinting ? "جاري الفتح..." : "طباعة الكروت"}</span>
            </button>

            <button
              type="button"
              onClick={exportPdf}
              disabled={anyExportBusy || codes.length === 0}
              className="px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-700 text-xs font-extrabold hover:border-[#1B9AAA]/40 hover:text-[#1B9AAA] transition-colors disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{isExportingPdf ? "جاري..." : "تصدير PDF"}</span>
            </button>

            <button
              type="button"
              onClick={exportExcel}
              disabled={anyExportBusy || codes.length === 0}
              className="px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-700 text-xs font-extrabold hover:border-[#1B9AAA]/40 hover:text-[#1B9AAA] transition-colors disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>
                {isExportingExcel ? "جاري التصدير..." : "الأكواد Excel"}
              </span>
            </button>

            <button
              type="button"
              onClick={exportAttendanceSheet}
              disabled={anyExportBusy || codes.length === 0}
              className="px-3 py-2 rounded-xl bg-[#06D6A0]/12 border border-[#06D6A0]/35 text-emerald-800 text-xs font-extrabold hover:bg-[#06D6A0]/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
            >
              <Users className="w-3.5 h-3.5" />
              <span>
                {isExportingAttendance ? "جاري التصدير..." : "شيت الحضور"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Codes Section Header: Filter Pills + Search + Selection */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", `الكل (${codes.length})`],
                ["unused", `غير مستخدم (${unusedCount})`],
                ["redeemed", `مستخدم (${redeemedCount})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCodeFilter(key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                  codeFilter === key
                    ? "bg-[#1B9AAA] text-white shadow-sm"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {codes.length > 0 && (
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={codeSearch}
                onChange={(event) => setCodeSearch(event.target.value)}
                placeholder="ابحث عن كود..."
                dir="ltr"
                className="w-full pr-9 pl-8 py-1.5 text-xs font-mono font-semibold text-right bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
              />
              {codeSearch && (
                <button
                  type="button"
                  onClick={() => setCodeSearch("")}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  aria-label="مسح البحث"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Select All / Bulk Delete Bar */}
        {filteredCodes.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-gray-50 border border-gray-200/80">
            <label className="flex items-center gap-2.5 text-xs font-extrabold text-gray-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allFilteredSelected}
                onChange={toggleSelectAllCodes}
                className="w-4 h-4 rounded border-gray-300 text-[#1B9AAA] focus:ring-[#1B9AAA] cursor-pointer"
              />
              <span>تحديد الكل ({filteredCodes.length})</span>
            </label>

            {selectedCodes.length > 0 && (
              <button
                type="button"
                onClick={requestDeleteSelectedCodes}
                disabled={isDeletingCodes}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#EF476F] to-red-600 text-white text-xs font-extrabold hover:shadow-md transition-all inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {isDeletingCodes
                    ? "جاري الحذف..."
                    : `حذف المحدد (${selectedCodes.length})`}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Codes List */}
        <div className="border border-gray-200/80 rounded-2xl overflow-hidden bg-white">
          {isCodesLoading ? (
            <div className="p-10 text-center space-y-2 text-gray-500">
              <Loader2 className="w-6 h-6 text-[#1B9AAA] animate-spin mx-auto" />
              <p className="text-sm font-semibold">جاري تحميل الأكواد...</p>
            </div>
          ) : codes.length === 0 ? (
            <div className="p-10 text-center space-y-2 text-gray-500">
              <KeyRound className="w-8 h-8 text-gray-300 mx-auto" />
              <p className="text-sm font-bold text-gray-600">
                لم يتم إنشاء أكواد لهذه الحصة بعد
              </p>
              <p className="text-xs text-gray-400">
                استخدم أزرار التوليد بالأعلى لإنشاء أكواد دخول فورية للطلاب
              </p>
            </div>
          ) : filteredCodes.length === 0 ? (
            <div className="p-8 text-center text-sm font-semibold text-gray-500">
              لا توجد أكواد مطابقة للتصفية أو البحث
            </div>
          ) : (
            <div className="max-h-[460px] overflow-y-auto modal-scroll divide-y divide-gray-100">
              {filteredCodes.map((code) => {
                const isSelected = selectedCodes.includes(code.id);
                const serialNumber = serialById.get(code.id) ?? 0;
                const usedAt = code.redeemedAt || code.attendance?.enteredAt;

                return (
                  <div
                    key={code.id}
                    className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors ${
                      isSelected
                        ? "bg-[#1B9AAA]/[0.06]"
                        : "hover:bg-gray-50/90"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectCode(code.id)}
                        className="w-4 h-4 rounded border-gray-300 text-[#1B9AAA] focus:ring-[#1B9AAA] cursor-pointer flex-shrink-0"
                      />
                      <span className="text-[11px] font-extrabold text-gray-500 font-mono bg-gray-100 px-2 py-0.5 rounded-lg flex-shrink-0">
                        #{serialNumber}
                      </span>
                      <span
                        className="font-mono text-sm font-extrabold text-[#1A1A1A] tracking-wide"
                        dir="ltr"
                      >
                        {code.code}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            void copyText(
                              code.code,
                              `code-${code.id}`,
                              `تم نسخ الكود ${code.code}`,
                            )
                          }
                          className="p-1.5 rounded-lg text-gray-400 hover:text-[#1B9AAA] hover:bg-[#1B9AAA]/10 transition-colors"
                          title="نسخ الكود"
                        >
                          {copiedKey === `code-${code.id}` ? (
                            <Check className="w-3.5 h-3.5 text-[#06D6A0]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyDirectCodeLink(code.code)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-[#1B9AAA] hover:bg-[#1B9AAA]/10 transition-colors"
                          title="نسخ رابط الدخول المباشر بهذا الكود"
                        >
                          {copiedKey === `link-${code.code}` ? (
                            <Check className="w-3.5 h-3.5 text-[#06D6A0]" />
                          ) : (
                            <Link2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 flex-shrink-0">
                      {code.isRedeemed && usedAt && (
                        <span className="text-[11px] font-semibold text-gray-400">
                          {formatEgyptDate(usedAt)}
                        </span>
                      )}
                      <span
                        className={`text-xs font-extrabold px-2.5 py-1 rounded-full ${
                          code.isRedeemed
                            ? "bg-[#06D6A0]/15 text-emerald-800 border border-[#06D6A0]/30"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {code.isRedeemed ? "مستخدم" : "غير مستخدم"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
