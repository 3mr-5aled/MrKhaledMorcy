import { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";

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
  versions: Array<{
    id: string;
    versionNumber: number;
    createdAt: string;
  }>;
}

export interface FileStats {
  totalFiles: number;
  totalSize: number;
  orphanedFiles: number;
  orphanedSize: number;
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

export function useFiles() {
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [stats, setStats] = useState<FileStats>({
    totalFiles: 0,
    totalSize: 0,
    orphanedFiles: 0,
    orphanedSize: 0,
  });
  const [pagination, setPaginationState] = useState({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [scanning, setScanning] = useState(false);

  // Filters
  const [filterType, setFilterTypeState] = useState("");
  const [filterUsedIn, setFilterUsedInState] = useState("");
  const [filterOrphaned, setFilterOrphanedState] = useState("");
  const [filterActive, setFilterActiveState] = useState("true");
  const [searchQuery, setSearchQueryState] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortBy, setSortByState] = useState("createdAt");
  const [sortOrder, setSortOrderState] = useState("desc");

  // View mode
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");

  // Version modal
  const [selectedFileForVersions, setSelectedFileForVersions] =
    useState<FileRecord | null>(null);
  const [showVersionsModal, setShowVersionsModal] = useState(false);

  // Debounce search input to prevent per-keystroke API storms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const resetPageAndSelection = useCallback(() => {
    setSelectedFiles(new Set());
    setLoading(true);
    setPaginationState((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
  }, []);

  const setFilterType = useCallback(
    (value: string) => {
      setFilterTypeState(value);
      resetPageAndSelection();
    },
    [resetPageAndSelection],
  );

  const setFilterUsedIn = useCallback(
    (value: string) => {
      setFilterUsedInState(value);
      resetPageAndSelection();
    },
    [resetPageAndSelection],
  );

  const setFilterOrphaned = useCallback(
    (value: string) => {
      setFilterOrphanedState(value);
      resetPageAndSelection();
    },
    [resetPageAndSelection],
  );

  const setFilterActive = useCallback(
    (value: string) => {
      setFilterActiveState(value);
      resetPageAndSelection();
    },
    [resetPageAndSelection],
  );

  const setSearchQuery = useCallback(
    (value: string) => {
      setSearchQueryState(value);
      resetPageAndSelection();
    },
    [resetPageAndSelection],
  );

  const setSortBy = useCallback(
    (value: string) => {
      setSortByState(value);
      resetPageAndSelection();
    },
    [resetPageAndSelection],
  );

  const setSortOrder = useCallback(
    (value: string) => {
      setSortOrderState(value);
      resetPageAndSelection();
    },
    [resetPageAndSelection],
  );

  const setPagination = useCallback(
    (next: { page: number; limit: number; total: number; totalPages: number }) => {
      setSelectedFiles(new Set());
      setLoading(true);
      setPaginationState(next);
    },
    [],
  );

  const fetchFiles = useCallback(() => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const params = new URLSearchParams({
          page: pagination.page.toString(),
          limit: pagination.limit.toString(),
          sortBy,
          sortOrder,
        });

        if (filterType) params.append("type", filterType);
        if (filterUsedIn) params.append("usedIn", filterUsedIn);
        if (filterOrphaned) params.append("isOrphaned", filterOrphaned);
        if (filterActive) params.append("isActive", filterActive);
        if (debouncedSearch) params.append("search", debouncedSearch);

        const res = await fetch(`/api/files?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Failed to fetch files");

        const data: FileResponse = await res.json();
        if (controller.signal.aborted) return;

        const nextFiles = Array.isArray(data.files) ? data.files : [];
        const visibleIds = new Set(nextFiles.map((f) => f.id));

        setFiles(nextFiles);
        setStats(data.stats);
        setPaginationState(data.pagination);
        // Prune any off-page selections so bulk delete only ever targets visible files
        setSelectedFiles((prev) => {
          let changed = false;
          const next = new Set<string>();
          for (const id of prev) {
            if (visibleIds.has(id)) {
              next.add(id);
            } else {
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        console.error("Error fetching files:", error);
        toast.error("فشل تحميل الملفات");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [
    pagination.page,
    pagination.limit,
    filterType,
    filterUsedIn,
    filterOrphaned,
    filterActive,
    debouncedSearch,
    sortBy,
    sortOrder,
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
      toast.success(
        `تم الفحص: ${data.results.newOrphans} ملف يتيم جديد، ${data.results.untrackedFiles} ملف غير مسجل`,
      );
      fetchFiles();
    } catch (error) {
      console.error("Error scanning:", error);
      toast.error("فشل فحص الملفات");
    } finally {
      setScanning(false);
    }
  };

  const getSelectedFilesInfo = () => {
    return files.filter((f) => selectedFiles.has(f.id));
  };

  const handleBulkDelete = async (reason: string) => {
    const visibleSelected = getSelectedFilesInfo();
    if (visibleSelected.length === 0) {
      setShowDeleteModal(false);
      return;
    }

    setDeleting(true);
    try {
      // Only send IDs that are currently visible and reviewed in the confirmation modal
      const fileIds = visibleSelected.map((f) => f.id);
      const res = await fetch("/api/files", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileIds, reason }),
      });

      if (!res.ok) throw new Error("Failed to delete");

      const data = await res.json();
      toast.success(data.message);
      setSelectedFiles(new Set());
      setShowDeleteModal(false);
      fetchFiles();
    } catch (error) {
      console.error("Error deleting files:", error);
      toast.error("فشل حذف الملفات");
    } finally {
      setDeleting(false);
    }
  };

  const toggleFileSelection = (fileId: string) => {
    const newSelection = new Set(selectedFiles);
    if (newSelection.has(fileId)) {
      newSelection.delete(fileId);
    } else {
      newSelection.add(fileId);
    }
    setSelectedFiles(newSelection);
  };

  const selectAll = () => {
    const visibleSelectedCount = files.filter((f) =>
      selectedFiles.has(f.id),
    ).length;
    if (files.length > 0 && visibleSelectedCount === files.length) {
      setSelectedFiles(new Set());
    } else {
      setSelectedFiles(new Set(files.map((f) => f.id)));
    }
  };

  return {
    files,
    stats,
    pagination,
    setPagination,
    loading,
    selectedFiles,
    setSelectedFiles,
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
  };
}
