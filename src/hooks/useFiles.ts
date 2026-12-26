"use client";

import { formatEgyptDate } from "@/lib/dateUtils";
import showToast from "@/lib/toast";
import { useCallback, useEffect, useState } from "react";

export type FileFolder =
  | "ALL"
  | "ANSWER"
  | "QUIZ"
  | "STUDENT"
  | "OTHER"
  | "ORPHANED"
  | "INACTIVE";

export interface FileRecord {
  id: string;
  path: string;
  type: string;
  size: number;
  originalName: string;
  mimeType: string | null;
  usedIn: string;
  linkedRecordId: string | null;
  uploadedBy: string | null;
  uploader: { id: string; name: string | null; email: string } | null;
  isOrphaned: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  versionsCount: number;
}

export interface FileStats {
  totalFiles: number;
  totalSize: number;
  orphanedFiles: number;
  orphanedSize: number;
  inactiveFiles: number;
  byUsage: {
    ANSWER: number;
    STUDENT: number;
    QUIZ: number;
    OTHER: number;
  };
}

export interface FileResponse {
  files: FileRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats: FileStats;
}

const DEFAULT_STATS: FileStats = {
  totalFiles: 0,
  totalSize: 0,
  orphanedFiles: 0,
  orphanedSize: 0,
  inactiveFiles: 0,
  byUsage: { ANSWER: 0, STUDENT: 0, QUIZ: 0, OTHER: 0 },
};

export function formatFileBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.min(
    sizes.length - 1,
    Math.floor(Math.log(bytes) / Math.log(k)),
  );
  return `${Math.round((bytes / Math.pow(k, i)) * 100) / 100} ${sizes[i]}`;
}

export function formatFileDate(date: string): string {
  return formatEgyptDate(date, "d MMM yyyy، hh:mm a");
}

export interface FileUsageMeta {
  label: string;
  longLabel: string;
  className: string;
}

export function getFileUsageMeta(usedIn: string): FileUsageMeta {
  switch (usedIn) {
    case "ANSWER":
      return {
        label: "إجابات",
        longLabel: "ملفات الإجابات",
        className: "bg-[#06D6A0]/15 text-emerald-800 border-[#06D6A0]/30",
      };
    case "QUIZ":
      return {
        label: "اختبارات",
        longLabel: "ملفات الاختبارات",
        className: "bg-[#1B9AAA]/12 text-[#1B9AAA] border-[#1B9AAA]/25",
      };
    case "STUDENT":
      return {
        label: "المتصدرين",
        longLabel: "صور المتصدرين",
        className: "bg-[#FFC43D]/25 text-amber-950 border-[#FFC43D]/45",
      };
    default:
      return {
        label: "أخرى",
        longLabel: "ملفات أخرى",
        className: "bg-gray-100 text-gray-700 border-gray-200",
      };
  }
}

export function useFiles() {
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [stats, setStats] = useState<FileStats>(DEFAULT_STATS);
  const [pagination, setPaginationState] = useState({
    page: 1,
    limit: 24,
    total: 0,
    totalPages: 0,
  });
  // Separate initial skeleton load from background refetches (prevents search flicker)
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [deleteTargetIds, setDeleteTargetIds] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [scanning, setScanning] = useState(false);

  // Filters
  const [activeFolder, setActiveFolderState] = useState<FileFolder>("ALL");
  const [filterType, setFilterTypeState] = useState("");
  const [searchQuery, setSearchQueryState] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortKey, setSortKeyState] = useState<
    "createdAt:desc" | "createdAt:asc" | "size:desc" | "size:asc"
  >("createdAt:desc");

  // View mode
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");

  // Modals
  const [previewFile, setPreviewFile] = useState<FileRecord | null>(null);
  const [selectedFileForVersions, setSelectedFileForVersions] =
    useState<FileRecord | null>(null);

  // Debounce search cleanly without wiping existing list on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPaginationState((prev) =>
        prev.page === 1 ? prev : { ...prev, page: 1 },
      );
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const setActiveFolder = useCallback((folder: FileFolder) => {
    setActiveFolderState(folder);
    setSelectedFiles(new Set());
    setPaginationState((prev) =>
      prev.page === 1 ? prev : { ...prev, page: 1 },
    );
  }, []);

  const setFilterType = useCallback((value: string) => {
    setFilterTypeState(value);
    setSelectedFiles(new Set());
    setPaginationState((prev) =>
      prev.page === 1 ? prev : { ...prev, page: 1 },
    );
  }, []);

  const setSortKey = useCallback(
    (value: "createdAt:desc" | "createdAt:asc" | "size:desc" | "size:asc") => {
      setSortKeyState(value);
      setPaginationState((prev) =>
        prev.page === 1 ? prev : { ...prev, page: 1 },
      );
    },
    [],
  );

  const setPage = useCallback((page: number) => {
    setSelectedFiles(new Set());
    setPaginationState((prev) => ({ ...prev, page }));
  }, []);

  const fetchFiles = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const [sortBy, sortOrder] = sortKey.split(":") as [string, string];

    void (async () => {
      setIsRefreshing(true);
      try {
        const params = new URLSearchParams({
          page: pagination.page.toString(),
          limit: pagination.limit.toString(),
          sortBy,
          sortOrder,
        });

        if (activeFolder === "INACTIVE") {
          params.append("isActive", "false");
        } else {
          params.append("isActive", "true");
          if (activeFolder === "ORPHANED") {
            params.append("isOrphaned", "true");
          } else if (activeFolder !== "ALL") {
            params.append("usedIn", activeFolder);
          }
        }

        if (filterType) params.append("type", filterType);
        if (debouncedSearch.trim()) {
          params.append("search", debouncedSearch.trim());
        }

        const res = await fetch(`/api/files?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Failed to fetch files");

        const data: FileResponse = await res.json();
        if (controller.signal.aborted) return;

        const nextFiles = Array.isArray(data.files) ? data.files : [];
        const visibleIds = new Set(nextFiles.map((f) => f.id));

        setFiles(nextFiles);
        setStats(data.stats ?? DEFAULT_STATS);
        setPaginationState(data.pagination);
        setSelectedFiles((prev) => {
          let changed = false;
          const next = new Set<string>();
          for (const id of prev) {
            if (visibleIds.has(id)) next.add(id);
            else changed = true;
          }
          return changed ? next : prev;
        });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        console.error("Error fetching files:", error);
        showToast.error("فشل تحميل الملفات");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setIsRefreshing(false);
        }
      }
    })();

    return () => controller.abort();
  }, [
    pagination.page,
    pagination.limit,
    activeFolder,
    filterType,
    debouncedSearch,
    sortKey,
    refreshTick,
  ]);

  const handleScanOrphans = async () => {
    setScanning(true);
    try {
      const res = await fetch("/api/files", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "scan" }),
      });

      if (!res.ok) throw new Error("Failed to scan");

      const data = await res.json();
      showToast.success(
        `تم الفحص: ${data.results.newOrphans} ملف يتيم جديد، ${data.results.untrackedFiles} ملف غير مسجل`,
      );
      fetchFiles();
    } catch (error) {
      console.error("Error scanning:", error);
      showToast.error("فشل فحص الملفات");
    } finally {
      setScanning(false);
    }
  };

  const openDeleteForSelected = () => {
    const ids = files.filter((f) => selectedFiles.has(f.id)).map((f) => f.id);
    if (ids.length > 0) setDeleteTargetIds(ids);
  };

  const openDeleteForFile = (fileId: string) => {
    setDeleteTargetIds([fileId]);
  };

  const deleteTargets = deleteTargetIds
    ? files.filter((f) => deleteTargetIds.includes(f.id))
    : [];

  const handleConfirmDelete = async (reason: string) => {
    if (deleteTargets.length === 0 || deleting) {
      setDeleteTargetIds(null);
      return;
    }

    setDeleting(true);
    try {
      const fileIds = deleteTargets.map((f) => f.id);
      const res = await fetch("/api/files", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileIds, reason }),
      });

      if (!res.ok) throw new Error("Failed to delete");

      const data = await res.json();
      showToast.success(data.message);
      setSelectedFiles((prev) => {
        const next = new Set(prev);
        for (const id of fileIds) next.delete(id);
        return next;
      });
      if (previewFile && fileIds.includes(previewFile.id)) {
        setPreviewFile(null);
      }
      setDeleteTargetIds(null);
      fetchFiles();
    } catch (error) {
      console.error("Error deleting files:", error);
      showToast.error("فشل حذف الملفات");
    } finally {
      setDeleting(false);
    }
  };

  const toggleFileSelection = (fileId: string) => {
    setSelectedFiles((prev) => {
      const next = new Set(prev);
      if (next.has(fileId)) next.delete(fileId);
      else next.add(fileId);
      return next;
    });
  };

  const selectAllVisible = () => {
    const visibleSelectedCount = files.filter((f) =>
      selectedFiles.has(f.id),
    ).length;
    if (files.length > 0 && visibleSelectedCount === files.length) {
      setSelectedFiles(new Set());
    } else {
      setSelectedFiles(new Set(files.map((f) => f.id)));
    }
  };

  const clearSelection = () => setSelectedFiles(new Set());

  const selectedFilesInfo = files.filter((f) => selectedFiles.has(f.id));

  return {
    files,
    stats,
    pagination,
    setPage,
    loading,
    isRefreshing,
    selectedFiles,
    selectedFilesInfo,
    deleteTargets,
    showDeleteModal: deleteTargetIds !== null && deleteTargets.length > 0,
    closeDeleteModal: () => setDeleteTargetIds(null),
    openDeleteForSelected,
    openDeleteForFile,
    deleting,
    scanning,
    activeFolder,
    setActiveFolder,
    filterType,
    setFilterType,
    searchQuery,
    setSearchQuery: setSearchQueryState,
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
  };
}
