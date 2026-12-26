"use client";

import {
  GradeNavigationRail,
  MasterDetailLayout,
} from "@/components/admin/navigation";
import ParticipantDetailModal from "@/components/admin/participants/ParticipantDetailModal";
import { type TrendFilter, useParticipants } from "@/hooks/useParticipants";
import { usePinnedGrades } from "@/hooks/usePinnedGrades";
import { formatEgyptDate } from "@/lib/dateUtils";
import { getNameInitial, getScoreTier } from "@/lib/quizDisplay";
import {
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ClipboardList,
  Clock,
  Loader2,
  Minus,
  Pin,
  Search,
  TrendingDown,
  TrendingUp,
  UserCheck,
  X,
} from "lucide-react";

const TREND_OPTIONS: ReadonlyArray<{ key: TrendFilter; label: string }> = [
  { key: "ALL", label: "الكل" },
  { key: "UP", label: "تحسّن" },
  { key: "STABLE", label: "ثابت" },
  { key: "DOWN", label: "تراجع" },
];

export default function AdminParticipantsPage() {
  const { pinnedIds, isPinned, togglePin } = usePinnedGrades();
  const {
    participants,
    totalParticipantsCount,
    gradeScopedCount,
    grades,
    isLoading,
    isRefreshing,
    search,
    setSearch,
    gradeId,
    setGradeId,
    trendFilter,
    setTrendFilter,
    selectedParticipantId,
    setSelectedParticipantId,
    getGradeCount,
    refreshParticipants,
  } = useParticipants();

  const selectedGrade = grades.find((g) => g.id === gradeId) ?? null;

  return (
    <div className="space-y-6">
      {/* Brand Header Banner (clean — no top global analytics pills) */}
      <header className="bg-gradient-to-l from-[#1B9AAA]/10 via-white to-[#06D6A0]/10 rounded-3xl border border-gray-100 p-5 flex items-center gap-3.5 shadow-sm">
        <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-[#1B9AAA] to-[#06D6A0] text-white flex items-center justify-center shadow-sm flex-shrink-0">
          <UserCheck className="w-7 h-7" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#1A1A1A]">
            متابعة الطلاب
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-gray-500 mt-0.5">
            درجات الطلاب وتطور مستواهم في الاختبارات التفاعلية
          </p>
        </div>
      </header>

      <MasterDetailLayout
        activeScopeLabel={selectedGrade?.name || "جميع المراحل"}
        rail={
          <GradeNavigationRail
            grades={grades}
            selectedGradeId={gradeId}
            onSelectGrade={setGradeId}
            getCount={getGradeCount}
            totalCount={totalParticipantsCount}
            pinnedIds={pinnedIds}
            onTogglePin={togglePin}
          />
        }
      >
        <section className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
          {/* Active Scope Header + Search & Trend Toolbar */}
          <div className="p-5 sm:p-6 space-y-4 border-b border-gray-100">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {selectedGrade && (
                  <button
                    type="button"
                    onClick={() => setGradeId("")}
                    className="p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 flex-shrink-0 transition-colors"
                    title="عرض جميع المراحل"
                    aria-label="العودة لجميع المراحل"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                <span
                  className="w-10 h-10 rounded-2xl text-white flex items-center justify-center shadow-xs flex-shrink-0"
                  style={{
                    backgroundColor: selectedGrade?.color || "#1B9AAA",
                  }}
                >
                  <UserCheck className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-extrabold text-[#1A1A1A] truncate">
                    {selectedGrade ? selectedGrade.name : "جميع الطلاب"}
                  </h2>
                  {selectedGrade && (
                    <p className="text-xs text-gray-500">
                      {selectedGrade.stage}
                    </p>
                  )}
                </div>
              </div>

              {selectedGrade && (
                <button
                  type="button"
                  onClick={() => togglePin(selectedGrade.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border inline-flex items-center gap-1.5 transition-colors ${
                    isPinned(selectedGrade.id)
                      ? "bg-[#FFC43D]/25 text-amber-900 border-[#FFC43D]/50 hover:bg-[#FFC43D]/40"
                      : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  <Pin
                    className={`w-3.5 h-3.5 ${
                      isPinned(selectedGrade.id) ? "fill-current" : ""
                    }`}
                  />
                  <span>
                    {isPinned(selectedGrade.id) ? "مثبتة بالأعلى" : "تثبيت الصف"}
                  </span>
                </button>
              )}
            </div>

            {/* Search & Trend Pills */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث باسم الطالب أو رقم التليفون..."
                  className="w-full pr-10 pl-9 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-sm focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
                />
                {isRefreshing && !isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#1B9AAA] absolute left-3 top-1/2 -translate-y-1/2" />
                ) : search ? (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="مسح البحث"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : null}
              </div>

              <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-2xl self-start sm:self-auto flex-shrink-0">
                {TREND_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setTrendFilter(opt.key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                      trendFilter === opt.key
                        ? "bg-white text-[#1B9AAA] shadow-sm"
                        : "text-gray-500 hover:text-gray-800"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Students List */}
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-gray-400">
              <Loader2 className="w-8 h-8 animate-spin text-[#1B9AAA]" />
              <span className="text-xs font-bold">
                جاري تحميل بيانات الطلاب...
              </span>
            </div>
          ) : participants.length === 0 ? (
            <div className="py-16 text-center space-y-2 px-4">
              <div className="w-16 h-16 rounded-2xl bg-gray-100 text-gray-400 flex items-center justify-center mx-auto">
                <UserCheck className="w-8 h-8" />
              </div>
              <p className="font-extrabold text-[#1A1A1A]">
                {gradeScopedCount > 0 || totalParticipantsCount > 0
                  ? "لا يوجد طلاب يطابقون هذا التصنيف"
                  : "لا يوجد طلاب مسجلون في الاختبارات التفاعلية بعد"}
              </p>
              {trendFilter !== "ALL" && gradeScopedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setTrendFilter("ALL")}
                  className="text-xs font-bold text-[#1B9AAA] hover:underline"
                >
                  عرض كل طلاب هذا الصف
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {participants.map((p) => {
                const tier = getScoreTier(p.averagePercentage);
                const pendingCount = p.pendingReviewCount ?? 0;

                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedParticipantId(p.id)}
                    className="p-4 sm:px-5 sm:py-4 hover:bg-gray-50/80 cursor-pointer flex flex-wrap items-center justify-between gap-4 transition-colors group"
                  >
                    {/* Student Identity & Meta (no phone / no outer delete button) */}
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center font-extrabold text-base flex-shrink-0 ${
                          p.totalAttempts > 0
                            ? tier.avatarClass
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {getNameInitial(p.name)}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-[#1A1A1A] group-hover:text-[#1B9AAA] transition-colors">
                            {p.name}
                          </span>
                          {!selectedGrade && p.grade && (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#1B9AAA]/10 text-[#1B9AAA]">
                              {p.grade.name}
                            </span>
                          )}
                          {pendingCount > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#EF476F]/12 text-[#EF476F]">
                              <AlertCircle className="w-3 h-3" />
                              {pendingCount} للتصحيح
                            </span>
                          )}
                        </div>

                        <div className="text-xs font-semibold text-gray-500 flex flex-wrap items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <ClipboardList className="w-3.5 h-3.5 text-gray-400" />
                            {p.quizzesTaken} اختبار ({p.totalAttempts} محاولة)
                          </span>
                          {p.latestSubmittedAt && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-gray-400" />
                              آخر حل:{" "}
                              {formatEgyptDate(
                                p.latestSubmittedAt,
                                "d MMM • h:mm a",
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Score Tier, Trend & Open Profile Chevron */}
                    <div className="flex items-center gap-2.5 sm:gap-3 flex-shrink-0">
                      {p.totalAttempts > 0 ? (
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-base font-extrabold tabular-nums ${tier.scoreClass}`}
                          >
                            {p.averagePercentage}%
                          </span>
                          <span
                            className={`hidden sm:inline-block px-2.5 py-1 rounded-xl border text-[11px] font-extrabold ${tier.badgeClass}`}
                          >
                            {tier.label}
                          </span>
                        </div>
                      ) : (
                        <span className="px-2.5 py-1 rounded-xl bg-gray-100 text-gray-500 text-xs font-bold">
                          بدون محاولات
                        </span>
                      )}

                      {p.trend === "UP" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-extrabold bg-[#06D6A0]/15 text-emerald-700">
                          <TrendingUp className="w-3.5 h-3.5" />
                          <span>تحسّن</span>
                        </span>
                      ) : p.trend === "DOWN" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-extrabold bg-[#EF476F]/12 text-[#EF476F]">
                          <TrendingDown className="w-3.5 h-3.5" />
                          <span>تراجع</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-gray-100 text-gray-500">
                          <Minus className="w-3.5 h-3.5" />
                          <span>ثابت</span>
                        </span>
                      )}

                      <span
                        className="p-1.5 rounded-xl text-gray-400 group-hover:text-[#1B9AAA] group-hover:bg-[#1B9AAA]/10 transition-colors"
                        aria-hidden="true"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </MasterDetailLayout>

      {/* Student Profile Modal (supports deleting individual attempts & full profile) */}
      {selectedParticipantId && (
        <ParticipantDetailModal
          participantId={selectedParticipantId}
          onClose={() => setSelectedParticipantId(null)}
          onMutated={refreshParticipants}
          onDeleted={() => {
            setSelectedParticipantId(null);
            refreshParticipants();
          }}
        />
      )}
    </div>
  );
}
