"use client";

import PageHeader from "@/components/admin/PageHeader";
import {
  GradeNavigationRail,
  MasterDetailLayout,
} from "@/components/admin/navigation";
import ConfirmDeleteDialog from "@/components/admin/participants/ConfirmDeleteDialog";
import CodeManager from "@/components/admin/sessions/CodeManager";
import SessionForm from "@/components/admin/sessions/SessionForm";
import { usePinnedGrades } from "@/hooks/usePinnedGrades";
import {
  type LiveSession,
  type SessionStatusFilter,
  useSessions,
} from "@/hooks/useSessions";
import {
  Calendar,
  ChevronLeft,
  Clock,
  MessageCircle,
  Pencil,
  Pin,
  Plus,
  Search,
  Tag,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";

function SessionStatusPill({ status }: { status: LiveSession["status"] }) {
  if (status === "Live") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#06D6A0]/15 text-emerald-800 border border-[#06D6A0]/35">
        <span className="w-2 h-2 rounded-full bg-[#06D6A0] animate-pulse" />
        مباشرة الآن
      </span>
    );
  }
  if (status === "Upcoming") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FFC43D]/25 text-amber-950 border border-[#FFC43D]/45">
        <Clock className="w-3 h-3" />
        قادمة
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-gray-200/80 text-gray-600">
      انتهت
    </span>
  );
}

function SessionAttendanceBar({ session }: { session: LiveSession }) {
  const { redeemedCodes, totalGenerated, attendanceRate } = session.analytics;
  return (
    <div className="space-y-1 min-w-[145px]">
      <div className="flex items-center justify-between text-[11px] font-extrabold gap-2">
        <span className="text-gray-600 inline-flex items-center gap-1">
          <Users className="w-3.5 h-3.5 text-[#1B9AAA]" />
          {redeemedCodes} / {totalGenerated} كود
        </span>
        <span className="text-[#1B9AAA]">{attendanceRate}%</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-gray-200 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] transition-all duration-300"
          style={{ width: `${Math.min(100, attendanceRate)}%` }}
        />
      </div>
    </div>
  );
}

export default function AdminSessionsPage() {
  const { pinnedIds, isPinned, togglePin } = usePinnedGrades();
  const {
    sessions,
    grades,
    codes,
    codeAnalytics,
    selectedSession,
    editingSession,
    formData,
    setFormData,
    showForm,
    setShowForm,
    isLoading,
    isSubmitting,
    isCodesLoading,
    isGenerating,
    filterGrade,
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
    showDeleteCodesConfirm,
    setShowDeleteCodesConfirm,
    isDeletingCodes,
    isPrinting,
    isExportingExcel,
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
    resetForm,
  } = useSessions();

  const activeGrade = grades.find((g) => g.id === filterGrade) ?? null;
  const activeScopeLabel = activeGrade ? activeGrade.name : "جميع المراحل";
  const hasActiveFilters =
    searchQuery.trim().length > 0 || statusFilter !== "all";

  const statusTabs: Array<{
    key: SessionStatusFilter;
    label: string;
    count: number;
  }> = [
    { key: "all", label: "الكل", count: statusCounts.all },
    { key: "Live", label: "مباشرة الآن", count: statusCounts.Live },
    { key: "Upcoming", label: "قادمة", count: statusCounts.Upcoming },
    { key: "Finished", label: "منتهية", count: statusCounts.Finished },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="إدارة الحصص المباشرة"
        description="اضغط على أي حصة للدخول مباشرة إلى بياناتها وإدارة أكواد الدخول والحضور"
        action={
          <button
            type="button"
            onClick={openCreateForm}
            className="px-5 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold hover:shadow-lg transition-all inline-flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span>إضافة حصة جديدة</span>
          </button>
        }
      />

      <MasterDetailLayout
        activeScopeLabel={activeScopeLabel}
        rail={
          <GradeNavigationRail
            grades={grades}
            selectedGradeId={filterGrade}
            onSelectGrade={selectGrade}
            getCount={getGradeCount}
            totalCount={sessions.length}
            pinnedIds={pinnedIds}
            onTogglePin={togglePin}
          />
        }
      >
        {selectedSession ? (
          <CodeManager
            selectedSession={selectedSession}
            codeAnalytics={codeAnalytics}
            isGenerating={isGenerating}
            isCodesLoading={isCodesLoading}
            customCodeCount={customCodeCount}
            setCustomCodeCount={setCustomCodeCount}
            generateCodes={generateCodes}
            printCards={printCards}
            exportPdf={exportPdf}
            exportExcel={exportExcel}
            exportAttendanceSheet={exportAttendanceSheet}
            codes={codes}
            filteredCodes={filteredCodes}
            codeFilter={codeFilter}
            setCodeFilter={setCodeFilter}
            codeSearch={codeSearch}
            setCodeSearch={setCodeSearch}
            selectedCodes={selectedCodes}
            toggleSelectCode={toggleSelectCode}
            toggleSelectAllCodes={toggleSelectAllCodes}
            requestDeleteSelectedCodes={requestDeleteSelectedCodes}
            isDeletingCodes={isDeletingCodes}
            isPrinting={isPrinting}
            isExportingExcel={isExportingExcel}
            isExportingPdf={isExportingPdf}
            isExportingAttendance={isExportingAttendance}
            onBack={closeSessionStudio}
            onEdit={openEditForm}
            onDelete={setDeleteConfirm}
          />
        ) : (
          <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-5">
            {/* Workspace Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
              <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                {activeGrade ? (
                  <span
                    className="w-3.5 h-3.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: activeGrade.color || "#1B9AAA" }}
                  />
                ) : (
                  <span className="w-9 h-9 rounded-xl bg-[#1B9AAA]/12 text-[#1B9AAA] flex items-center justify-center flex-shrink-0">
                    <Video className="w-4 h-4" />
                  </span>
                )}
                <h2 className="text-lg font-extrabold text-[#1A1A1A] truncate">
                  {activeScopeLabel}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-gray-100 text-gray-600">
                  {filteredSessions.length} حصة
                </span>
                {statusCounts.Live > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#06D6A0]/15 text-emerald-800 border border-[#06D6A0]/35">
                    <span className="w-2 h-2 rounded-full bg-[#06D6A0] animate-pulse" />
                    {statusCounts.Live} مباشرة
                  </span>
                )}
              </div>

              {activeGrade && (
                <button
                  type="button"
                  onClick={() => togglePin(activeGrade.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors ${
                    isPinned(activeGrade.id)
                      ? "bg-[#FFC43D]/20 border-[#FFC43D]/50 text-amber-950"
                      : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                  <span>
                    {isPinned(activeGrade.id) ? "مثبتة بالأعلى" : "تثبيت الصف"}
                  </span>
                </button>
              )}
            </div>

            {/* Contextual Search + Status Filters */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="ابحث بعنوان الحصة، الوصف، أو الرمز..."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  className="w-full pr-10 pl-9 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    aria-label="مسح البحث"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {statusTabs.map((tab) => {
                  const active = statusFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setStatusFilter(tab.key)}
                      className={`px-3 py-2 rounded-xl text-xs font-extrabold transition-colors inline-flex items-center gap-1.5 ${
                        active
                          ? "bg-[#1B9AAA] text-white shadow-sm"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded-md text-[10px] ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-white text-gray-600"
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sessions List */}
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
                    className="p-4 rounded-2xl border border-gray-100 bg-gray-50/70 animate-pulse flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-2 flex-1 min-w-[200px]">
                      <div className="h-5 bg-gray-200 rounded-lg w-1/2" />
                      <div className="h-3.5 bg-gray-200 rounded-lg w-2/3" />
                    </div>
                    <div className="h-8 bg-gray-200 rounded-xl w-36" />
                    <div className="h-8 bg-gray-200 rounded-xl w-24" />
                  </div>
                ))}
              </div>
            ) : filteredSessions.length === 0 ? (
              <div className="py-14 px-4 text-center space-y-3 rounded-2xl border border-dashed border-gray-200 bg-gray-50/50">
                <div className="w-12 h-12 rounded-2xl bg-[#1B9AAA]/10 text-[#1B9AAA] flex items-center justify-center mx-auto">
                  <Video className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="font-extrabold text-sm text-[#1A1A1A]">
                    {hasActiveFilters
                      ? "لا توجد حصص مطابقة لنتائج البحث أو التصفية"
                      : activeGrade
                        ? `لا توجد حصص مباشرة لـ «${activeGrade.name}» بعد`
                        : "لا توجد حصص مباشرة بعد"}
                  </p>
                  <p className="text-xs text-gray-500">
                    {hasActiveFilters
                      ? "جرّب تغيير كلمة البحث أو حالة الحصة"
                      : "ابدأ بإنشاء حصة جديدة لتوليد أكواد الدخول للطلاب"}
                  </p>
                </div>
                <div className="pt-1 flex items-center justify-center gap-2">
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setStatusFilter("all");
                      }}
                      className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-gray-700 text-xs font-extrabold hover:bg-gray-50 transition-colors"
                    >
                      إعادة ضبط الفلاتر
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={openCreateForm}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white text-xs font-extrabold hover:shadow-md transition-all inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>إضافة حصة جديدة</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredSessions.map((session) => {
                  const customSlug =
                    session.slug && session.slug !== "SESSION"
                      ? session.slug
                      : null;

                  return (
                    <div
                      key={session.id}
                      onClick={() => void loadCodes(session)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          void loadCodes(session);
                        }
                      }}
                      className="group flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-gray-50/70 hover:bg-white border border-gray-200/80 hover:border-[#1B9AAA]/45 hover:shadow-sm transition-all cursor-pointer"
                    >
                      {/* Title + Metadata */}
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-extrabold text-sm sm:text-base text-[#1A1A1A] group-hover:text-[#1B9AAA] transition-colors">
                            {session.title}
                          </h3>
                          <SessionStatusPill status={session.status} />
                          {customSlug && (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold font-mono bg-[#1B9AAA]/10 text-[#1B9AAA]"
                              dir="ltr"
                            >
                              <Tag className="w-2.5 h-2.5" />
                              {customSlug}
                            </span>
                          )}
                        </div>

                        {session.description && (
                          <p className="text-xs text-gray-500 line-clamp-1">
                            {session.description}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs font-semibold text-gray-500">
                          {!activeGrade && (
                            <span className="inline-flex items-center gap-1.5 text-gray-700 font-bold">
                              <span
                                className="w-2 h-2 rounded-full flex-shrink-0"
                                style={{
                                  backgroundColor:
                                    session.grade.color || "#1B9AAA",
                                }}
                              />
                              {session.grade.name}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-[#1B9AAA]" />
                            {session.formattedSessionDateTime}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-gray-400" />
                            {session.durationMinutes} دقيقة
                          </span>
                          {session.whatsappLink && (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <MessageCircle className="w-3.5 h-3.5" />
                              واتساب
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Attendance Progress + Row Actions */}
                      <div className="flex flex-wrap items-center gap-3 sm:gap-4 w-full sm:w-auto justify-between sm:justify-end">
                        <SessionAttendanceBar session={session} />

                        <div
                          className="flex items-center gap-1.5"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openEditForm(session)}
                            className="p-2 rounded-xl text-gray-500 hover:text-[#1B9AAA] hover:bg-[#1B9AAA]/10 transition-colors"
                            title="تعديل الحصة"
                            aria-label={`تعديل ${session.title}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirm(session)}
                            className="p-2 rounded-xl text-gray-500 hover:text-[#EF476F] hover:bg-[#EF476F]/10 transition-colors"
                            title="حذف الحصة"
                            aria-label={`حذف ${session.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void loadCodes(session)}
                            className="px-3 py-1.5 rounded-xl bg-[#1B9AAA]/12 text-[#1B9AAA] group-hover:bg-[#1B9AAA] group-hover:text-white text-xs font-extrabold inline-flex items-center gap-1 transition-colors"
                          >
                            <span>فتح الحصة</span>
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </MasterDetailLayout>

      {showForm && (
        <SessionForm
          formData={formData}
          setFormData={setFormData}
          grades={grades}
          editingSession={editingSession}
          isSubmitting={isSubmitting}
          onSubmit={handleSubmit}
          onClose={() => {
            setShowForm(false);
            resetForm();
          }}
        />
      )}

      {deleteConfirm && (
        <ConfirmDeleteDialog
          title="حذف الحصة المباشرة"
          description="هل أنت متأكد من حذف هذه الحصة؟ سيتم حذف جميع الأكواد وسجل الحضور المرتبط بها نهائياً."
          details={[
            { label: "الحصة", value: deleteConfirm.title },
            { label: "الصف الدراسي", value: deleteConfirm.grade.name },
            {
              label: "الأكواد / الحضور",
              value: `${deleteConfirm.analytics.redeemedCodes} مستخدم من ${deleteConfirm.analytics.totalGenerated} كود`,
            },
          ]}
          confirmLabel="حذف الحصة"
          isDeleting={isDeletingSession}
          onConfirm={handleDelete}
          onCancel={() => setDeleteConfirm(null)}
        />
      )}

      {showDeleteCodesConfirm && selectedSession && (
        <ConfirmDeleteDialog
          title="حذف الأكواد المحددة"
          description="هل أنت متأكد من حذف الأكواد المحددة من هذه الحصة؟ لن يتمكن الطلاب من استخدامها بعد الحذف."
          details={[
            { label: "الحصة", value: selectedSession.title },
            { label: "عدد الأكواد المحددة", value: `${selectedCodes.length} كود` },
          ]}
          confirmLabel={`حذف ${selectedCodes.length} كود`}
          isDeleting={isDeletingCodes}
          onConfirm={confirmDeleteSelectedCodes}
          onCancel={() => setShowDeleteCodesConfirm(false)}
        />
      )}
    </div>
  );
}
