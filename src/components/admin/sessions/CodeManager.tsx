import React from "react";
import { LiveSession, SessionAnalytics, SessionCode } from "@/hooks/useSessions";

interface CodeManagerProps {
  selectedSession: LiveSession | null;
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
  selectedCodes: string[];
  toggleSelectCode: (id: string) => void;
  toggleSelectAllCodes: () => void;
  deleteSelectedCodes: () => void;
  isDeletingCodes: boolean;
  isPrinting: boolean;
  isExportingExcel: boolean;
  isExportingPdf: boolean;
  isExportingAttendance: boolean;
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
  selectedCodes,
  toggleSelectCode,
  toggleSelectAllCodes,
  deleteSelectedCodes,
  isDeletingCodes,
  isPrinting,
  isExportingExcel,
  isExportingPdf,
  isExportingAttendance,
}: CodeManagerProps) {
  if (!selectedSession) {
    return (
      <aside className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 h-fit">
        <div className="text-center py-10 text-gray-500">
          اختر حصة لعرض الأكواد والإحصائيات
        </div>
      </aside>
    );
  }

  const unusedCount = codes.filter((c) => !c.isRedeemed).length;
  const redeemedCount = codes.filter((c) => c.isRedeemed).length;

  return (
    <aside className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 h-fit">
      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-1">
          {selectedSession.title}
        </h2>
        <p className="text-sm text-gray-500 mb-5">
          {selectedSession.grade.name} -{" "}
          {selectedSession.formattedSessionDateTime}
        </p>

        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="rounded-xl bg-gray-50 p-3">
            <p className="text-xs text-gray-500">Generated Codes</p>
            <p className="text-xl font-bold text-gray-900">
              {codeAnalytics?.totalGenerated ?? 0}
            </p>
          </div>
          <div className="rounded-xl bg-gray-50 p-3">
            <p className="text-xs text-gray-500">Redeemed Codes</p>
            <p className="text-xl font-bold text-gray-900">
              {codeAnalytics?.redeemedCodes ?? 0}
            </p>
          </div>
          <div className="rounded-xl bg-gray-50 p-3">
            <p className="text-xs text-gray-500">Unused Codes</p>
            <p className="text-xl font-bold text-gray-900">
              {codeAnalytics?.unusedCodes ?? 0}
            </p>
          </div>
          <div className="rounded-xl bg-gray-50 p-3">
            <p className="text-xs text-gray-500">Attendance Rate</p>
            <p className="text-xl font-bold text-gray-900">
              {codeAnalytics?.attendanceRate ?? 0}%
            </p>
          </div>
        </div>

        <div className="space-y-3 mb-5">
          <div className="grid grid-cols-3 gap-2">
            {[10, 20, 50].map((count) => (
              <button
                key={count}
                onClick={() => generateCodes(count)}
                disabled={isGenerating || isCodesLoading}
                className="px-3 py-2 rounded-xl bg-[#1B9AAA]/10 text-[#1B9AAA] font-bold hover:bg-[#1B9AAA]/20 disabled:opacity-50 disabled:cursor-not-allowed text-xs md:text-sm"
              >
                Generate {count}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={500}
              value={customCodeCount}
              onChange={(event) =>
                setCustomCodeCount(Number(event.target.value))
              }
              disabled={isGenerating || isCodesLoading}
              className="min-w-0 flex-1 px-3 py-2 border border-gray-200 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <button
              onClick={() => generateCodes(customCodeCount)}
              disabled={isGenerating || isCodesLoading}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white font-bold disabled:opacity-60 disabled:cursor-not-allowed min-w-[100px] flex items-center justify-center"
            >
              {isGenerating ? "جاري..." : "Generate"}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={printCards}
              disabled={isPrinting || isExportingExcel || isExportingPdf || isExportingAttendance}
              className="px-3 py-2 rounded-xl border border-gray-200 font-bold hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed text-xs"
            >
              {isPrinting ? "جاري..." : "Print Cards"}
            </button>
            <button
              type="button"
              onClick={exportPdf}
              disabled={isPrinting || isExportingExcel || isExportingPdf || isExportingAttendance}
              className="px-3 py-2 rounded-xl border border-gray-200 font-bold hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed text-xs"
            >
              {isExportingPdf ? "جاري..." : "Export PDF"}
            </button>
            <button
              type="button"
              onClick={exportExcel}
              disabled={isPrinting || isExportingExcel || isExportingPdf || isExportingAttendance}
              className="px-3 py-2 rounded-xl border border-gray-200 font-bold hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed text-xs"
            >
              {isExportingExcel ? "جاري..." : "Export Excel"}
            </button>
            <button
              type="button"
              onClick={exportAttendanceSheet}
              disabled={isPrinting || isExportingExcel || isExportingPdf || isExportingAttendance}
              className="px-3 py-2 rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-700 font-bold hover:from-emerald-100/50 hover:to-teal-100/50 disabled:opacity-50 disabled:cursor-not-allowed text-xs"
            >
              {isExportingAttendance ? "جاري..." : "Export Attendance Sheet"}
            </button>
          </div>
        </div>

        {codes.length > 0 && (
          <>
            <div className="flex gap-1 mb-3 border-b border-gray-100 pb-3">
              <button
                type="button"
                onClick={() => setCodeFilter("all")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  codeFilter === "all"
                    ? "bg-[#1B9AAA] text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                الكل ({codes.length})
              </button>
              <button
                type="button"
                onClick={() => setCodeFilter("unused")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  codeFilter === "unused"
                    ? "bg-[#1B9AAA] text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                غير مستخدم ({unusedCount})
              </button>
              <button
                type="button"
                onClick={() => setCodeFilter("redeemed")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  codeFilter === "redeemed"
                    ? "bg-[#1B9AAA] text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                مستخدم ({redeemedCount})
              </button>
            </div>

            {filteredCodes.length > 0 && (
              <div className="flex items-center justify-between gap-3 mb-3 bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                <label className="flex items-center gap-2 text-xs font-bold text-gray-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={filteredCodes.every((c) => selectedCodes.includes(c.id))}
                    onChange={toggleSelectAllCodes}
                    className="w-4 h-4 rounded border-gray-300 text-[#1B9AAA] focus:ring-[#1B9AAA]"
                  />
                  <span>تحديد الكل</span>
                </label>

                {selectedCodes.length > 0 && (
                  <button
                    type="button"
                    onClick={deleteSelectedCodes}
                    disabled={isDeletingCodes}
                    className="px-2.5 py-1.5 bg-[#EF476F] hover:bg-red-600 text-white rounded-lg text-xs font-bold flex items-center gap-1 transition-all disabled:opacity-50"
                  >
                    {isDeletingCodes ? "جاري الحذف..." : `حذف المحدد (${selectedCodes.length})`}
                  </button>
                )}
              </div>
            )}
          </>
        )}

        <div className="border border-gray-100 rounded-xl overflow-hidden max-h-[350px] overflow-y-auto">
          {isCodesLoading ? (
            <div className="p-6 text-center text-gray-500">
              جاري التحميل...
            </div>
          ) : codes.length === 0 ? (
            <div className="p-6 text-center text-gray-500">
              لم يتم إنشاء أكواد بعد
            </div>
          ) : filteredCodes.length === 0 ? (
            <div className="p-6 text-center text-gray-500">
              لا توجد أكواد مطابقة للتصفية
            </div>
          ) : (
            filteredCodes.map((code) => {
              const isSelected = selectedCodes.includes(code.id);
              const serialNumber = codes.findIndex((c) => c.id === code.id);
              return (
                <div
                  key={code.id}
                  className={`flex items-center justify-between gap-3 px-4 py-3 border-b border-gray-100 last:border-b-0 hover:bg-gray-50 transition-colors ${
                    isSelected ? "bg-[#1B9AAA]/5" : ""
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectCode(code.id)}
                      className="w-4 h-4 rounded border-gray-300 text-[#1B9AAA] focus:ring-[#1B9AAA] cursor-pointer"
                    />
                    <span className="text-[10px] font-bold text-gray-400 font-mono bg-gray-100 px-1.5 py-0.5 rounded">
                      S/N: {serialNumber + 1}
                    </span>
                    <span className="font-mono text-sm" dir="ltr">
                      {code.code}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-bold px-2 py-1 rounded-full ${
                      code.isRedeemed
                        ? "bg-[#06D6A0]/10 text-[#047857]"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {code.isRedeemed ? "مستخدم" : "غير مستخدم"}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}
