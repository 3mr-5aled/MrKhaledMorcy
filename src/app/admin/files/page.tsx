"use client";

import ConfirmBulkDeleteModal from "@/components/admin/ConfirmBulkDeleteModal";
import VersionsModal from "@/components/admin/files/VersionsModal";
import { useFiles } from "@/hooks/useFiles";
import PageHeader from "@/components/admin/PageHeader";
import { 
  Search, 
  Trash2, 
  LayoutGrid, 
  List as ListIcon, 
  RefreshCw, 
  FileText, 
  History, 
  ExternalLink, 
  AlertCircle
} from "lucide-react";

export default function FileManagerPage() {
  const {
    files,
    stats,
    pagination,
    setPagination,
    loading,
    selectedFiles,
    showDeleteModal,
    setShowDeleteModal,
    deleting,
    scanning,
    filterType,
    setFilterType,
    filterUsedIn,
    setFilterUsedIn,
    filterOrphaned,
    setFilterOrphaned,
    filterActive,
    setFilterActive,
    searchQuery,
    setSearchQuery,
    sortBy,
    setSortBy,
    sortOrder,
    setSortOrder,
    viewMode,
    setViewMode,
    selectedFileForVersions,
    setSelectedFileForVersions,
    showVersionsModal,
    setShowVersionsModal,
    fetchFiles,
    handleScanOrphans,
    handleBulkDelete,
    toggleFileSelection,
    selectAll,
    getSelectedFilesInfo,
  } = useFiles();

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
  };

  const formatDate = (date: string): string => {
    return new Date(date).toLocaleDateString("ar-EG", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div>
      {/* Header */}
      <PageHeader
        title="إدارة الملفات"
        description="إدارة شاملة لجميع الملفات المرفوعة مع إمكانية التتبع والتحكم"
      />

      {/* Stats Cards */}
      <div className="mb-6 grid grid-cols-1 gap-6 md:grid-cols-4">
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100">
          <div className="text-sm text-gray-500 font-bold">إجمالي الملفات</div>
          <div className="mt-1 text-3xl font-extrabold text-[#1B9AAA]">
            {stats.totalFiles}
          </div>
          <div className="mt-1.5 text-xs text-gray-500 font-mono">
            {formatBytes(stats.totalSize)}
          </div>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100">
          <div className="text-sm text-gray-500 font-bold">ملفات يتيمة</div>
          <div className="mt-1 text-3xl font-extrabold text-[#D97706]">
            {stats.orphanedFiles}
          </div>
          <div className="mt-1.5 text-xs text-gray-500 font-mono">
            {formatBytes(stats.orphanedSize)}
          </div>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100">
          <div className="text-sm text-gray-500 font-bold">ملفات نشطة</div>
          <div className="mt-1 text-3xl font-extrabold text-[#06D6A0]">
            {stats.totalFiles - stats.orphanedFiles}
          </div>
          <div className="mt-1.5 text-xs text-gray-500 font-mono">
            {formatBytes(stats.totalSize - stats.orphanedSize)}
          </div>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100">
          <div className="text-sm text-gray-500 font-bold">محدد</div>
          <div className="mt-1 text-3xl font-extrabold text-purple-600">
            {selectedFiles.size}
          </div>
          <div className="mt-1.5 text-xs text-gray-500 font-mono">
            {formatBytes(
              getSelectedFilesInfo().reduce((sum, f) => sum + f.size, 0),
            )}
          </div>
        </div>
      </div>

      {/* Actions Bar */}
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 shadow-sm border border-gray-100">
        <button
          onClick={handleScanOrphans}
          disabled={scanning}
          className="flex items-center rounded-xl bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] px-4 py-2.5 text-white font-bold hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 gap-2 text-sm"
        >
          <RefreshCw className={`h-4 w-4 ${scanning ? "animate-spin" : ""}`} />
          <span>{scanning ? "جاري الفحص..." : "فحص الملفات اليتيمة"}</span>
        </button>

        <button
          onClick={() => setShowDeleteModal(true)}
          disabled={selectedFiles.size === 0}
          className="flex items-center rounded-xl bg-gradient-to-r from-[#EF476F] to-red-600 px-4 py-2.5 text-white font-bold hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all disabled:cursor-not-allowed disabled:opacity-50 gap-2 text-sm"
        >
          <Trash2 className="h-4 w-4" />
          <span>حذف المحدد ({selectedFiles.size})</span>
        </button>

        <div className="mr-auto flex gap-1 border border-gray-100 rounded-xl p-1 bg-gray-50">
          <button
            onClick={() => setViewMode("list")}
            className={`rounded-lg p-2 transition-all ${
              viewMode === "list"
                ? "bg-white text-[#1B9AAA] shadow-sm border border-gray-200"
                : "text-gray-500 hover:text-gray-800"
            }`}
            title="عرض قائمة"
          >
            <ListIcon className="h-5 w-5" />
          </button>
          <button
            onClick={() => setViewMode("grid")}
            className={`rounded-lg p-2 transition-all ${
              viewMode === "grid"
                ? "bg-white text-[#1B9AAA] shadow-sm border border-gray-200"
                : "text-gray-500 hover:text-gray-800"
            }`}
            title="عرض شبكة"
          >
            <LayoutGrid className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 grid grid-cols-1 gap-4 rounded-2xl bg-white p-4 shadow-sm border border-gray-100 md:grid-cols-6">
        <div>
          <label className="mb-1.5 block text-sm font-bold text-gray-700">
            النوع
          </label>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="w-full rounded-xl border border-gray-300 p-2.5 text-sm focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
          >
            <option value="">الكل</option>
            <option value="PDF">PDF</option>
            <option value="IMAGE">صورة</option>
            <option value="THUMBNAIL">صورة مصغرة</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-bold text-gray-700">
            الاستخدام
          </label>
          <select
            value={filterUsedIn}
            onChange={(e) => setFilterUsedIn(e.target.value)}
            className="w-full rounded-xl border border-gray-300 p-2.5 text-sm focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
          >
            <option value="">الكل</option>
            <option value="ANSWER">إجابات</option>
            <option value="STUDENT">طلاب</option>
            <option value="QUIZ">اختبارات</option>
            <option value="OTHER">أخرى</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-bold text-gray-700">
            الحالة
          </label>
          <select
            value={filterOrphaned}
            onChange={(e) => setFilterOrphaned(e.target.value)}
            className="w-full rounded-xl border border-gray-300 p-2.5 text-sm focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
          >
            <option value="">الكل</option>
            <option value="false">مرتبط</option>
            <option value="true">يتيم</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-bold text-gray-700">
            نشط
          </label>
          <select
            value={filterActive}
            onChange={(e) => setFilterActive(e.target.value)}
            className="w-full rounded-xl border border-gray-300 p-2.5 text-sm focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
          >
            <option value="">الكل</option>
            <option value="true">نشط</option>
            <option value="false">غير نشط</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-bold text-gray-700">
            ترتيب حسب
          </label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full rounded-xl border border-gray-300 p-2.5 text-sm focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
          >
            <option value="createdAt">تاريخ الإنشاء</option>
            <option value="updatedAt">تاريخ التعديل</option>
            <option value="size">الحجم</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-bold text-gray-700">
            الاتجاه
          </label>
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="w-full rounded-xl border border-gray-300 p-2.5 text-sm focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
          >
            <option value="desc">تنازلي</option>
            <option value="asc">تصاعدي</option>
          </select>
        </div>
      </div>

      {/* Search */}
      <div className="mb-6 rounded-xl bg-white p-4 shadow-sm border border-gray-100 flex items-center gap-3">
        <Search className="h-5 w-5 text-gray-400" />
        <input
          type="text"
          placeholder="بحث في أسماء الملفات والمسارات..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full outline-none text-sm text-gray-800 placeholder-gray-400"
        />
      </div>

      {/* Files List/Grid */}
      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="text-center">
            <RefreshCw className="mx-auto h-10 w-10 animate-spin text-[#1B9AAA] mb-2" />
            <p className="text-gray-600 font-medium">جاري التحميل...</p>
          </div>
        </div>
      ) : files.length === 0 ? (
        <div className="rounded-2xl bg-white p-12 text-center shadow-sm border border-gray-100">
          <AlertCircle className="mx-auto h-16 w-16 text-gray-400" />
          <p className="mt-4 text-lg text-gray-600 font-medium">
            لا توجد ملفات تطابق المعايير المحددة
          </p>
        </div>
      ) : viewMode === "list" ? (
        <div className="rounded-2xl bg-white shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="p-4 w-10">
                    <input
                      type="checkbox"
                      checked={selectedFiles.size === files.length && files.length > 0}
                      onChange={selectAll}
                      className="h-4 w-4 rounded border-gray-300 text-[#1B9AAA] focus:ring-[#1B9AAA] cursor-pointer"
                    />
                  </th>
                  <th className="p-4 text-right text-sm font-bold text-gray-700">
                    الملف
                  </th>
                  <th className="p-4 text-right text-sm font-bold text-gray-700">
                    النوع
                  </th>
                  <th className="p-4 text-right text-sm font-bold text-gray-700">
                    الحجم
                  </th>
                  <th className="p-4 text-right text-sm font-bold text-gray-700">
                    الاستخدام
                  </th>
                  <th className="p-4 text-right text-sm font-bold text-gray-700">
                    الحالة
                  </th>
                  <th className="p-4 text-right text-sm font-bold text-gray-700">
                    التاريخ
                  </th>
                  <th className="p-4 text-right text-sm font-bold text-gray-700">
                    إجراءات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {files.map((file) => {
                  const isSelected = selectedFiles.has(file.id);
                  return (
                    <tr
                      key={file.id}
                      className={`transition-colors hover:bg-gray-50 ${
                        isSelected ? "bg-[#1B9AAA]/5" : ""
                      }`}
                    >
                      <td className="p-4">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleFileSelection(file.id)}
                          className="h-4 w-4 rounded border-gray-300 text-[#1B9AAA] focus:ring-[#1B9AAA] cursor-pointer"
                        />
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          {file.type === "IMAGE" ? (
                            <img
                              src={file.path}
                              alt={file.originalName}
                              className="h-10 w-10 rounded object-cover border border-gray-200"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded bg-gray-100 border border-gray-200 text-gray-500">
                              <FileText className="h-5 w-5" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-bold text-gray-900" title={file.originalName}>
                              {file.originalName}
                            </div>
                            <div className="truncate text-xs text-gray-500 font-mono mt-0.5 max-w-[200px] md:max-w-[350px]" title={file.path}>
                              {file.path}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="rounded-full bg-[#1B9AAA]/10 px-2 py-0.5 text-xs font-semibold text-[#1B9AAA]">
                          {file.type}
                        </span>
                      </td>
                      <td className="p-4 text-sm text-gray-600 font-mono">
                        {formatBytes(file.size)}
                      </td>
                      <td className="p-4">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                            file.usedIn === "ANSWER"
                              ? "bg-[#06D6A0]/10 text-[#059669]"
                              : file.usedIn === "STUDENT"
                                ? "bg-purple-50 text-purple-600 border border-purple-100"
                                : file.usedIn === "QUIZ"
                                  ? "bg-[#1B9AAA]/10 text-[#1B9AAA]"
                                  : "bg-gray-100 text-gray-800"
                          }`}
                        >
                          {file.usedIn === "ANSWER"
                            ? "إجابة"
                            : file.usedIn === "STUDENT"
                              ? "طالب"
                              : file.usedIn === "QUIZ"
                                ? "اختبار"
                                : "أخرى"}
                        </span>
                        </td>
                        <td className="p-4">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                              file.isOrphaned
                                ? "bg-[#FFC43D]/10 text-[#B45309]"
                                : "bg-[#06D6A0]/10 text-[#059669]"
                            }`}
                          >
                            {file.isOrphaned ? "يتيم" : "مرتبط"}
                          </span>
                        </td>
                        <td className="p-4 text-sm text-gray-600">
                          {formatDate(file.createdAt)}
                        </td>
                        <td className="p-4">
                          <div className="flex gap-2">
                            {file.versions.length > 1 && (
                              <button
                                onClick={() => {
                                  setSelectedFileForVersions(file);
                                  setShowVersionsModal(true);
                                }}
                                className="rounded p-1.5 text-[#1B9AAA] hover:bg-[#1B9AAA]/10 transition-colors"
                                title="عرض الإصدارات"
                              >
                                <History className="h-4 w-4" />
                              </button>
                            )}
                            <a
                              href={file.path}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded p-1.5 text-[#06D6A0] hover:bg-[#06D6A0]/10 transition-colors"
                              title="فتح الملف"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-6">
            {files.map((file) => {
              const isSelected = selectedFiles.has(file.id);
              return (
                <div
                  key={file.id}
                  className={`relative rounded-2xl border-2 p-4 transition-all hover:shadow-md ${
                    isSelected
                      ? "border-[#1B9AAA] bg-[#1B9AAA]/5 ring-2 ring-[#1B9AAA]/10"
                      : "border-gray-150 hover:border-gray-300 bg-white shadow-sm"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleFileSelection(file.id)}
                    className="absolute left-3 top-3 h-4 w-4 rounded border-gray-300 text-[#1B9AAA] focus:ring-[#1B9AAA] cursor-pointer"
                  />
                  {file.type === "IMAGE" ? (
                    <img
                      src={file.path}
                      alt={file.originalName}
                      className="mb-2 h-32 w-full rounded-xl object-cover border border-gray-200"
                    />
                  ) : (
                    <div className="mb-2 flex h-32 items-center justify-center rounded-xl bg-gray-100 text-gray-400 border border-gray-200">
                      <FileText className="h-10 w-10" />
                    </div>
                  )}
                  <div className="truncate text-sm font-bold text-gray-900">
                    {file.originalName}
                  </div>
                  <div className="mt-1 text-xs text-gray-500 font-mono">
                    {formatBytes(file.size)}
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        file.isOrphaned
                          ? "bg-[#FFC43D]/10 text-[#B45309]"
                          : "bg-[#06D6A0]/10 text-[#059669]"
                      }`}
                    >
                      {file.isOrphaned ? "يتيم" : "مرتبط"}
                    </span>
                    <span className="rounded-full bg-[#1B9AAA]/10 px-2 py-0.5 text-[10px] font-bold text-[#1B9AAA]">
                      {file.type}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="mt-6 flex items-center justify-between rounded-xl bg-white p-4 shadow-sm border border-gray-100">
            <div className="text-sm text-gray-600 font-medium">
              صفحة {pagination.page} من {pagination.totalPages} ({pagination.total} ملف)
            </div>
            <div className="flex gap-2">
              <button
                onClick={() =>
                  setPagination({ ...pagination, page: pagination.page - 1 })
                }
                disabled={pagination.page === 1}
                className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-bold transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                السابق
              </button>
              <button
                onClick={() =>
                  setPagination({ ...pagination, page: pagination.page + 1 })
                }
                disabled={pagination.page === pagination.totalPages}
                className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-bold transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                التالي
              </button>
            </div>
          </div>
        )}

      {/* Delete Confirmation Modal */}
      <ConfirmBulkDeleteModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleBulkDelete}
        files={getSelectedFilesInfo()}
        isDeleting={deleting}
      />

      {/* Versions Modal */}
      {showVersionsModal && selectedFileForVersions && (
        <VersionsModal
          selectedFileForVersions={selectedFileForVersions}
          onClose={() => {
            setShowVersionsModal(false);
            setSelectedFileForVersions(null);
          }}
          fetchFiles={fetchFiles}
          formatDate={formatDate}
        />
      )}
    </div>
  );
}
