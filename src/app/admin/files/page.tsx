"use client";

import ConfirmBulkDeleteModal from "@/components/admin/ConfirmBulkDeleteModal";
import PageHeader from "@/components/admin/PageHeader";
import { FilePreviewModal } from "@/components/admin/files/FilePreviewModal";
import VersionsModal from "@/components/admin/files/VersionsModal";
import {
  formatFileBytes,
  formatFileDate,
  useFiles,
  type FileFolder,
  type FileRecord,
} from "@/hooks/useFiles";
import { toSafeHref } from "@/lib/urlSafety";
import {
  AlertTriangle,
  Archive,
  ClipboardList,
  ExternalLink,
  Eye,
  File as FileIcon,
  FileText,
  FolderOpen,
  HardDrive,
  History,
  LayoutGrid,
  List as ListIcon,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Trophy,
} from "lucide-react";
import Image from "next/image";

function getUsageMeta(usedIn: string) {
  switch (usedIn) {
    case "ANSWER":
      return {
        label: "إجابات",
        className: "bg-[#06D6A0]/15 text-emerald-800 border-[#06D6A0]/30",
      };
    case "QUIZ":
      return {
        label: "اختبارات",
        className: "bg-[#1B9AAA]/12 text-[#1B9AAA] border-[#1B9AAA]/25",
      };
    case "STUDENT":
      return {
        label: "المتصدرين",
        className: "bg-[#FFC43D]/25 text-amber-950 border-[#FFC43D]/45",
      };
    default:
      return {
        label: "أخرى",
        className: "bg-gray-100 text-gray-700 border-gray-200",
      };
  }
}

function FileThumb({
  file,
  variant,
}: {
  file: FileRecord;
  variant: "list" | "grid";
}) {
  const isImage = file.type === "IMAGE" || file.type === "THUMBNAIL";
  const safeSrc = isImage ? toSafeHref(file.path) : null;

  if (safeSrc) {
    return (
      <div
        className={`relative overflow-hidden border border-gray-200 bg-gray-100 flex-shrink-0 ${
          variant === "list"
            ? "w-11 h-11 rounded-xl"
            : "w-full h-32 rounded-xl"
        }`}
      >
        <Image
          src={safeSrc}
          alt={file.originalName}
          fill
          sizes={variant === "list" ? "44px" : "(max-width: 640px) 50vw, 220px"}
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`border border-[#EF476F]/25 bg-[#EF476F]/10 text-[#EF476F] flex flex-col items-center justify-center gap-1 flex-shrink-0 ${
        variant === "list" ? "w-11 h-11 rounded-xl" : "w-full h-32 rounded-xl"
      }`}
    >
      <FileText className={variant === "list" ? "w-5 h-5" : "w-8 h-8"} />
      {variant === "grid" && (
        <span className="text-[10px] font-extrabold uppercase">
          {file.type}
        </span>
      )}
    </div>
  );
}

export default function FileManagerPage() {
  const {
    files,
    stats,
    pagination,
    setPage,
    loading,
    isRefreshing,
    selectedFiles,
    selectedFilesInfo,
    deleteTargets,
    showDeleteModal,
    closeDeleteModal,
    openDeleteForSelected,
    openDeleteForFile,
    deleting,
    scanning,
    activeFolder,
    setActiveFolder,
    filterType,
    setFilterType,
    searchQuery,
    setSearchQuery,
    sortKey,
    setSortKey,
    viewMode,
    setViewMode,
    previewFile,
    setPreviewFile,
    selectedFileForVersions,
    setSelectedFileForVersions,
    fetchFiles,
    handleScanOrphans,
    handleConfirmDelete,
    toggleFileSelection,
    selectAllVisible,
    clearSelection,
  } = useFiles();

  const primaryFolders: ReadonlyArray<{
    key: FileFolder;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count: number;
    color: string;
  }> = [
    {
      key: "ALL",
      label: "كل الملفات",
      icon: FolderOpen,
      count: stats.totalFiles,
      color: "#1B9AAA",
    },
    {
      key: "ANSWER",
      label: "ملفات الإجابات",
      icon: FileText,
      count: stats.byUsage.ANSWER,
      color: "#06D6A0",
    },
    {
      key: "QUIZ",
      label: "ملفات الاختبارات",
      icon: ClipboardList,
      count: stats.byUsage.QUIZ,
      color: "#1B9AAA",
    },
    {
      key: "STUDENT",
      label: "صور المتصدرين",
      icon: Trophy,
      count: stats.byUsage.STUDENT,
      color: "#FFC43D",
    },
    {
      key: "OTHER",
      label: "ملفات أخرى",
      icon: FileIcon,
      count: stats.byUsage.OTHER,
      color: "#6B7280",
    },
  ];

  const maintenanceFolders: ReadonlyArray<{
    key: FileFolder;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count: number;
    color: string;
  }> = [
    {
      key: "ORPHANED",
      label: "ملفات يتيمة (للتنظيف)",
      icon: AlertTriangle,
      count: stats.orphanedFiles,
      color: "#EF476F",
    },
    {
      key: "INACTIVE",
      label: "ملفات غير نشطة",
      icon: Archive,
      count: stats.inactiveFiles,
      color: "#6B7280",
    },
  ];

  const activeFolderLabel =
    [...primaryFolders, ...maintenanceFolders].find(
      (f) => f.key === activeFolder,
    )?.label || "كل الملفات";

  const activeSize = Math.max(0, stats.totalSize - stats.orphanedSize);
  const activePct =
    stats.totalSize > 0
      ? Math.round((activeSize / stats.totalSize) * 100)
      : 100;
  const orphanPct = Math.max(0, 100 - activePct);
  const selectedSize = selectedFilesInfo.reduce((sum, f) => sum + f.size, 0);
  const allVisibleSelected =
    files.length > 0 && files.every((f) => selectedFiles.has(f.id));

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex justify-between items-center">
          <div className="space-y-2">
            <div className="h-8 bg-gray-200 rounded-xl w-44" />
            <div className="h-4 bg-gray-200 rounded-xl w-72" />
          </div>
          <div className="h-12 bg-gray-200 rounded-xl w-44" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 h-96 bg-white rounded-3xl border border-gray-100" />
          <div className="lg:col-span-8 h-96 bg-white rounded-3xl border border-gray-100" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="إدارة الملفات"
        description="تصفح الملفات كمجلدات منظمة، معاينتها قبل الحذف، وتنظيف الملفات اليتيمة بسهولة"
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            {selectedFiles.size > 0 && (
              <button
                type="button"
                onClick={openDeleteForSelected}
                className="px-4 py-3 rounded-xl bg-gradient-to-r from-[#EF476F] to-red-600 text-white text-sm font-bold hover:shadow-lg transition-all inline-flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                <span>حذف المحدد ({selectedFiles.size})</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleScanOrphans}
              disabled={scanning}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white text-sm font-bold hover:shadow-lg transition-all inline-flex items-center gap-2 disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${scanning ? "animate-spin" : ""}`}
              />
              <span>
                {scanning ? "جاري الفحص..." : "فحص الملفات اليتيمة"}
              </span>
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Right Folder Rail (4 cols, sticky) */}
        <aside className="lg:col-span-4 bg-white rounded-3xl border border-gray-100 shadow-sm p-4 space-y-4 lg:sticky lg:top-4">
          {/* Primary Usage Folders */}
          <div className="rounded-2xl border border-gray-200/90 bg-gray-50/90 overflow-hidden shadow-2xs">
            <div className="px-3.5 py-2.5 bg-[#1B9AAA]/12 border-b border-[#1B9AAA]/20 flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[#0f6b78]">
                <span className="w-6 h-6 rounded-lg bg-[#1B9AAA] text-white flex items-center justify-center">
                  <FolderOpen className="w-3.5 h-3.5" />
                </span>
                <span>مجلدات المحتوى</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/80 text-[11px] font-extrabold text-[#0f6b78]">
                {stats.totalFiles}
              </span>
            </div>

            <div className="p-2.5 space-y-1.5">
              {primaryFolders.map((item) => {
                const Icon = item.icon;
                const active = activeFolder === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveFolder(item.key)}
                    className={`w-full px-3 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-between transition-all ${
                      active
                        ? "bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white shadow-sm"
                        : "bg-white text-gray-800 border border-gray-200/80 hover:border-[#1B9AAA]/40"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
                          active ? "bg-white/20 text-white" : "bg-gray-50"
                        }`}
                        style={active ? undefined : { color: item.color }}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold flex-shrink-0 ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cleanup & Archive Folders */}
          <div className="rounded-2xl border border-[#FFC43D]/55 bg-[#FFC43D]/[0.06] overflow-hidden shadow-2xs">
            <div className="px-3.5 py-2.5 bg-[#FFC43D]/25 border-b border-[#FFC43D]/40 flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-950">
                <span className="w-6 h-6 rounded-lg bg-amber-500 text-white flex items-center justify-center">
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
                <span>التنظيف والأرشيف</span>
              </span>
            </div>

            <div className="p-2.5 space-y-1.5">
              {maintenanceFolders.map((item) => {
                const Icon = item.icon;
                const active = activeFolder === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveFolder(item.key)}
                    className={`w-full px-3 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-between transition-all ${
                      active
                        ? item.key === "ORPHANED"
                          ? "bg-[#EF476F] text-white shadow-sm"
                          : "bg-[#1A1A1A] text-white shadow-sm"
                        : "bg-white text-gray-800 border border-[#FFC43D]/35 hover:border-amber-400"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
                          active ? "bg-white/20 text-white" : "bg-gray-50"
                        }`}
                        style={active ? undefined : { color: item.color }}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold flex-shrink-0 ${
                        active
                          ? "bg-white/20 text-white"
                          : item.key === "ORPHANED" && item.count > 0
                            ? "bg-[#EF476F]/12 text-[#EF476F]"
                            : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compact Storage Health Meter */}
          <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80 space-y-3">
            <div className="flex items-center justify-between text-xs font-extrabold text-[#1A1A1A]">
              <span className="inline-flex items-center gap-1.5">
                <HardDrive className="w-4 h-4 text-[#1B9AAA]" />
                <span>مساحة التخزين</span>
              </span>
              <span className="font-mono text-[#1B9AAA]">
                {formatFileBytes(stats.totalSize)}
              </span>
            </div>

            <div className="h-2.5 w-full rounded-full bg-gray-200 overflow-hidden flex">
              <div
                className="bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] h-full transition-all"
                style={{ width: `${activePct}%` }}
                title={`نشط: ${formatFileBytes(activeSize)}`}
              />
              {orphanPct > 0 && (
                <div
                  className="bg-[#FFC43D] h-full transition-all"
                  style={{ width: `${orphanPct}%` }}
                  title={`يتيم: ${formatFileBytes(stats.orphanedSize)}`}
                />
              )}
            </div>

            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-emerald-700">
                نشط: {formatFileBytes(activeSize)}
              </span>
              <span className="text-amber-800">
                يتيم: {formatFileBytes(stats.orphanedSize)}
              </span>
            </div>
          </div>
        </aside>

        {/* Left Main File Browser (8 cols) */}
        <section className="lg:col-span-8 bg-white rounded-3xl border border-gray-100 shadow-sm p-5 space-y-4">
          {/* Active Folder Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#1A1A1A]">
                {activeFolderLabel}
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                عرض {files.length} من إجمالي {pagination.total} ملف
              </p>
            </div>

            {/* List / Grid Switcher */}
            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`p-2 rounded-lg transition-all ${
                  viewMode === "list"
                    ? "bg-white text-[#1B9AAA] shadow-2xs"
                    : "text-gray-500 hover:text-gray-800"
                }`}
                title="عرض قائمة"
                aria-label="عرض قائمة"
              >
                <ListIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`p-2 rounded-lg transition-all ${
                  viewMode === "grid"
                    ? "bg-white text-[#1B9AAA] shadow-2xs"
                    : "text-gray-500 hover:text-gray-800"
                }`}
                title="عرض شبكة"
                aria-label="عرض شبكة"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search + Type Pills + Sort */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث باسم الملف أو المسار..."
                  className="w-full pr-10 pl-10 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-[#1B9AAA] outline-none"
                />
                {isRefreshing && (
                  <Loader2 className="w-4 h-4 animate-spin text-[#1B9AAA] absolute left-3.5 top-1/2 -translate-y-1/2" />
                )}
              </div>

              <select
                value={sortKey}
                onChange={(e) =>
                  setSortKey(
                    e.target.value as
                      | "createdAt:desc"
                      | "createdAt:asc"
                      | "size:desc"
                      | "size:asc",
                  )
                }
                aria-label="ترتيب الملفات"
                className="px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-extrabold text-gray-700 outline-none focus:bg-white focus:ring-2 focus:ring-[#1B9AAA]"
              >
                <option value="createdAt:desc">الأحدث أولاً</option>
                <option value="createdAt:asc">الأقدم أولاً</option>
                <option value="size:desc">الأكبر حجماً</option>
                <option value="size:asc">الأصغر حجماً</option>
              </select>
            </div>

            {/* Type Quick Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["", "كل الأنواع"],
                  ["PDF", "PDF"],
                  ["IMAGE", "صور"],
                  ["THUMBNAIL", "مصغّرات"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterType(key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all ${
                    filterType === key
                      ? "bg-[#1B9AAA] text-white border-[#1B9AAA]"
                      : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Selection Bar */}
          {files.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-gray-50 border border-gray-100">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={selectAllVisible}
                  className="w-4 h-4 rounded accent-[#1B9AAA] cursor-pointer"
                />
                <span className="text-xs font-extrabold text-gray-700">
                  تحديد الكل في الصفحة ({files.length})
                </span>
              </label>

              {selectedFiles.size > 0 && (
                <div className="flex items-center gap-3 text-xs">
                  <span className="font-bold text-[#1B9AAA]">
                    المحدد: {selectedFiles.size} ({formatFileBytes(selectedSize)}
                    )
                  </span>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="font-bold text-gray-500 hover:text-gray-800"
                  >
                    إلغاء التحديد
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Files List or Grid */}
          {files.length === 0 ? (
            <div className="py-14 text-center space-y-2 rounded-2xl bg-gray-50/70 border border-dashed border-gray-200">
              <FolderOpen className="w-10 h-10 text-gray-300 mx-auto" />
              <p className="text-sm font-bold text-gray-500">
                لا توجد ملفات مطابقة في هذا المجلد
              </p>
            </div>
          ) : viewMode === "list" ? (
            <div className="space-y-2">
              {files.map((file) => {
                const isSelected = selectedFiles.has(file.id);
                const usage = getUsageMeta(file.usedIn);
                const safeHref = toSafeHref(file.path);

                return (
                  <div
                    key={file.id}
                    onClick={() => setPreviewFile(file)}
                    className={`group flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? "bg-[#1B9AAA]/[0.05] border-[#1B9AAA]/50"
                        : "bg-gray-50/70 hover:bg-white border-gray-200/80 hover:border-[#1B9AAA]/40 hover:shadow-2xs"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleFileSelection(file.id)}
                          aria-label={`تحديد ${file.originalName}`}
                          className="w-4 h-4 rounded accent-[#1B9AAA] cursor-pointer"
                        />
                      </div>

                      <FileThumb file={file} variant="list" />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3
                            className="font-extrabold text-sm text-[#1A1A1A] group-hover:text-[#1B9AAA] transition-colors truncate max-w-[260px] sm:max-w-[340px]"
                            title={file.originalName}
                          >
                            {file.originalName}
                          </h3>
                          {file.isOrphaned && (
                            <span className="px-2 py-0.5 rounded-full bg-[#FFC43D]/25 text-amber-950 text-[10px] font-extrabold">
                              يتيم
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-gray-500">
                          <span className="font-mono font-bold text-gray-700">
                            {formatFileBytes(file.size)}
                          </span>
                          <span>•</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${usage.className}`}
                          >
                            {usage.label}
                          </span>
                          <span>•</span>
                          <span>{formatFileDate(file.createdAt)}</span>
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1.5 flex-shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewFile(file)}
                        className="p-2 rounded-xl bg-[#FFC43D]/20 text-amber-900 hover:bg-[#FFC43D]/40 transition-colors"
                        title="معاينة الملف"
                        aria-label={`معاينة ${file.originalName}`}
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {file.versionsCount > 1 && (
                        <button
                          type="button"
                          onClick={() => setSelectedFileForVersions(file)}
                          className="p-2 rounded-xl bg-[#1B9AAA]/12 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white transition-colors"
                          title={`الإصدارات (${file.versionsCount})`}
                          aria-label={`إصدارات ${file.originalName}`}
                        >
                          <History className="w-4 h-4" />
                        </button>
                      )}

                      {safeHref && (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-xl bg-[#06D6A0]/15 text-emerald-700 hover:bg-[#06D6A0] hover:text-white transition-colors"
                          title="فتح في نافذة جديدة"
                          aria-label={`فتح ${file.originalName}`}
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => openDeleteForFile(file.id)}
                        className="p-2 rounded-xl bg-[#EF476F]/10 text-[#EF476F] hover:bg-[#EF476F] hover:text-white transition-colors"
                        title="حذف الملف"
                        aria-label={`حذف ${file.originalName}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {files.map((file) => {
                const isSelected = selectedFiles.has(file.id);
                const usage = getUsageMeta(file.usedIn);

                return (
                  <div
                    key={file.id}
                    onClick={() => setPreviewFile(file)}
                    className={`group relative rounded-2xl border-2 p-3 transition-all cursor-pointer flex flex-col gap-2.5 ${
                      isSelected
                        ? "border-[#1B9AAA] bg-[#1B9AAA]/[0.04]"
                        : "border-gray-100 hover:border-[#1B9AAA]/40 bg-white shadow-2xs hover:shadow-md"
                    }`}
                  >
                    <div
                      className="absolute top-5 left-5 z-10"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleFileSelection(file.id)}
                        aria-label={`تحديد ${file.originalName}`}
                        className="w-4 h-4 rounded accent-[#1B9AAA] cursor-pointer shadow-xs"
                      />
                    </div>

                    <FileThumb file={file} variant="grid" />

                    <div className="min-w-0">
                      <h3
                        className="font-extrabold text-xs text-[#1A1A1A] truncate"
                        title={file.originalName}
                      >
                        {file.originalName}
                      </h3>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <span className="text-[11px] font-mono font-bold text-gray-500">
                          {formatFileBytes(file.size)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            file.isOrphaned
                              ? "bg-[#FFC43D]/25 text-amber-950 border-[#FFC43D]/45"
                              : usage.className
                          }`}
                        >
                          {file.isOrphaned ? "يتيم" : usage.label}
                        </span>
                      </div>
                    </div>

                    <div
                      className="pt-2 border-t border-gray-100 flex items-center justify-between gap-1.5 mt-auto"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewFile(file)}
                        className="flex-1 py-1.5 rounded-lg bg-[#FFC43D]/20 text-amber-900 hover:bg-[#FFC43D]/35 text-[11px] font-extrabold inline-flex items-center justify-center gap-1 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>معاينة</span>
                      </button>

                      {file.versionsCount > 1 && (
                        <button
                          type="button"
                          onClick={() => setSelectedFileForVersions(file)}
                          className="p-1.5 rounded-lg bg-[#1B9AAA]/12 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white transition-colors"
                          title="الإصدارات"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openDeleteForFile(file.id)}
                        className="p-1.5 rounded-lg bg-[#EF476F]/10 text-[#EF476F] hover:bg-[#EF476F] hover:text-white transition-colors"
                        title="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-bold text-gray-500">
                صفحة {pagination.page} من {pagination.totalPages} (
                {pagination.total} ملف)
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage(Math.max(1, pagination.page - 1))}
                  disabled={pagination.page <= 1}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-extrabold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                >
                  السابق
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPage(
                      Math.min(pagination.totalPages, pagination.page + 1),
                    )
                  }
                  disabled={pagination.page >= pagination.totalPages}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-extrabold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                >
                  التالي
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Inline File Preview Modal */}
      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          onClose={() => setPreviewFile(null)}
          onOpenVersions={(file) => setSelectedFileForVersions(file)}
          onDelete={(fileId) => openDeleteForFile(fileId)}
        />
      )}

      {/* Delete Confirmation Modal (Single & Bulk) */}
      <ConfirmBulkDeleteModal
        isOpen={showDeleteModal}
        onClose={closeDeleteModal}
        onConfirm={handleConfirmDelete}
        files={deleteTargets}
        isDeleting={deleting}
      />

      {/* Versions History Modal */}
      {selectedFileForVersions && (
        <VersionsModal
          selectedFileForVersions={selectedFileForVersions}
          onClose={() => setSelectedFileForVersions(null)}
          fetchFiles={fetchFiles}
        />
      )}
    </div>
  );
}
