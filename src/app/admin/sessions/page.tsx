"use client";

import PageHeader from "@/components/admin/PageHeader";
import { useSessions, statusLabel, statusClass } from "@/hooks/useSessions";
import SessionForm from "@/components/admin/sessions/SessionForm";
import CodeManager from "@/components/admin/sessions/CodeManager";
import { Plus, AlertTriangle } from "lucide-react";

export default function AdminSessionsPage() {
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
    isDeletingCodes,
    isPrinting,
    isExportingExcel,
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
    resetForm,
  } = useSessions();

  return (
    <div>
      <PageHeader
        title="إدارة الحصص المباشرة"
        description="إنشاء حصص مباشرة وتوليد أكواد دخول للطلاب"
        action={
          <button
            onClick={openCreateForm}
            className="px-6 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold hover:shadow-lg transition-all flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span>إضافة حصة جديدة</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
          <p className="text-sm text-gray-600 mb-1">Generated Codes</p>
          <p className="text-3xl font-bold text-gray-900">
            {sessions.reduce(
              (total, session) => total + session.analytics.totalGenerated,
              0,
            )}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
          <p className="text-sm text-gray-600 mb-1">Redeemed Codes</p>
          <p className="text-3xl font-bold text-gray-900">
            {sessions.reduce(
              (total, session) => total + session.analytics.redeemedCodes,
              0,
            )}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
          <p className="text-sm text-gray-600 mb-1">Live Sessions</p>
          <p className="text-3xl font-bold text-gray-900">
            {sessions.filter((session) => session.status === "Live").length}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            placeholder="بحث..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
          />
          <select
            value={filterGrade}
            onChange={(event) => setFilterGrade(event.target.value)}
            className="px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none"
          >
            <option value="">كل الصفوف</option>
            {grades.map((grade) => (
              <option key={grade.id} value={grade.id}>
                {grade.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_420px] gap-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                    الحصة
                  </th>
                  <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                    الصف
                  </th>
                  <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                    الميعاد
                  </th>
                  <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                    الحالة
                  </th>
                  <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                    الحضور
                  </th>
                  <th className="px-6 py-4 text-right text-sm font-bold text-gray-700">
                    إجراءات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-6 py-4">
                        <div className="h-5 bg-gray-200 rounded-lg w-1/2 mb-2"></div>
                        <div className="h-4 bg-gray-200 rounded-lg w-3/4"></div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="h-5 bg-gray-200 rounded-lg w-16"></div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="h-5 bg-gray-200 rounded-lg w-24"></div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="h-6 bg-gray-200 rounded-full w-16"></div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="h-5 bg-gray-200 rounded-lg w-20"></div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex gap-2">
                          <div className="h-8 bg-gray-200 rounded-lg w-8"></div>
                          <div className="h-8 bg-gray-200 rounded-lg w-8"></div>
                          <div className="h-8 bg-gray-200 rounded-lg w-8"></div>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : filteredSessions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-12 text-center text-gray-500"
                    >
                      لا توجد حصص مباشرة
                    </td>
                  </tr>
                ) : (
                  filteredSessions.map((session) => (
                    <tr
                      key={session.id}
                      className={`hover:bg-gray-50 cursor-pointer transition-colors ${
                        selectedSession?.id === session.id ? "bg-[#1B9AAA]/5" : ""
                      }`}
                      onClick={() => loadCodes(session)}
                    >
                      <td className="px-6 py-4">
                        <div className="font-semibold text-gray-900">
                          {session.title}
                        </div>
                        {session.description && (
                          <div className="text-sm text-gray-500 mt-1">
                            {session.description}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {session.grade.name}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {session.formattedSessionDateTime}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold ${statusClass(
                            session.status,
                          )}`}
                        >
                          {statusLabel(session.status)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {session.analytics.redeemedCodes} /{" "}
                        {session.analytics.totalGenerated} (
                        {session.analytics.attendanceRate}%)
                      </td>
                      <td className="px-6 py-4">
                        <div
                          className="flex items-center gap-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => loadCodes(session)}
                            className="text-[#1B9AAA] hover:text-[#06D6A0] font-semibold text-sm"
                          >
                            الأكواد
                          </button>
                          <button
                            onClick={() => openEditForm(session)}
                            className="text-[#9B59B6] hover:text-[#8E44AD] font-semibold text-sm"
                          >
                            تعديل
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(session.id)}
                            className="text-[#EF476F] hover:text-red-600 font-semibold text-sm"
                          >
                            حذف
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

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
          selectedCodes={selectedCodes}
          toggleSelectCode={toggleSelectCode}
          toggleSelectAllCodes={toggleSelectAllCodes}
          deleteSelectedCodes={deleteSelectedCodes}
          isDeletingCodes={isDeletingCodes}
          isPrinting={isPrinting}
          isExportingExcel={isExportingExcel}
          isExportingPdf={isExportingPdf}
          isExportingAttendance={isExportingAttendance}
        />
      </div>

      {showForm && (
        <SessionForm
          formData={formData}
          setFormData={setFormData}
          grades={grades}
          editingSession={editingSession}
          onSubmit={handleSubmit}
          onClose={() => {
            setShowForm(false);
            resetForm();
          }}
        />
      )}

      {deleteConfirm && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setDeleteConfirm(null)}
        >
          <div
            className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="w-16 h-16 rounded-full bg-[#EF476F]/10 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-[#EF476F]" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 text-center mb-2">
              تأكيد الحذف
            </h3>
            <p className="text-gray-600 text-center mb-6">
              هل أنت متأكد من حذف هذه الحصة؟ سيتم حذف الأكواد والحضور معها.
            </p>
            <div className="flex gap-4">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 px-6 py-3 border-2 border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-50 transition-all"
              >
                إلغاء
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 px-6 py-3 bg-[#EF476F] text-white rounded-xl font-bold hover:bg-red-600 transition-all"
              >
                حذف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
