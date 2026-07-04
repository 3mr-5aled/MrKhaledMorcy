import { useEffect, useState } from "react";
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
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [scanning, setScanning] = useState(false);

  // Filters
  const [filterType, setFilterType] = useState("");
  const [filterUsedIn, setFilterUsedIn] = useState("");
  const [filterOrphaned, setFilterOrphaned] = useState("");
  const [filterActive, setFilterActive] = useState("true");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");

  // View mode
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");

  // Version modal
  const [selectedFileForVersions, setSelectedFileForVersions] =
    useState<FileRecord | null>(null);
  const [showVersionsModal, setShowVersionsModal] = useState(false);

  useEffect(() => {
    fetchFiles();
  }, [
    pagination.page,
    filterType,
    filterUsedIn,
    filterOrphaned,
    filterActive,
    searchQuery,
    sortBy,
    sortOrder,
  ]);

  const fetchFiles = async () => {
    setLoading(true);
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
      if (searchQuery) params.append("search", searchQuery);

      const res = await fetch(`/api/files?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch files");

      const data: FileResponse = await res.json();
      setFiles(data.files);
      setStats(data.stats);
      setPagination(data.pagination);
    } catch (error) {
      console.error("Error fetching files:", error);
      toast.error("فشل تحميل الملفات");
    } finally {
      setLoading(false);
    }
  };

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

  const handleBulkDelete = async (reason: string) => {
    setDeleting(true);
    try {
      const fileIds = Array.from(selectedFiles);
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
    if (selectedFiles.size === files.length) {
      setSelectedFiles(new Set());
    } else {
      setSelectedFiles(new Set(files.map((f) => f.id)));
    }
  };

  const getSelectedFilesInfo = () => {
    return files.filter((f) => selectedFiles.has(f.id));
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
