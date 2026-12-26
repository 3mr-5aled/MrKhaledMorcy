"use client";

import showToast from "@/lib/toast";
import { toSafeYouTubeEmbedUrl } from "@/lib/urlSafety";
import type { Answer } from "@/types/entities";
import { useEffect, useState } from "react";

export type PreviewState = {
  show: boolean;
  type: "PDF" | "IMAGE" | "YOUTUBE" | "DRIVE" | "EXTERNAL_LINK" | null;
  url: string;
  images: string[];
  title: string;
};

export function useAnswers() {
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [previewModal, setPreviewModal] = useState<PreviewState>({
    show: false,
    type: null,
    url: "",
    images: [],
    title: "",
  });

  // Pagination and search
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<string>("");
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("");
  const itemsPerPage = 10;

  const getYouTubeEmbedUrl = (url: string) => toSafeYouTubeEmbedUrl(url) ?? "";

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const answersRes = await fetch("/api/answers", {
          signal: controller.signal,
        });
        if (!answersRes.ok) {
          throw new Error("Failed to fetch answers");
        }
        const answersData = await answersRes.json();
        if (controller.signal.aborted) return;

        const safeAnswers = Array.isArray(answersData) ? answersData : [];
        setAnswers(safeAnswers);
        const maxPage = Math.max(
          1,
          Math.ceil(safeAnswers.length / itemsPerPage),
        );
        setCurrentPage((prev) => Math.min(prev, maxPage));
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        showToast.error("حدث خطأ أثناء جلب البيانات");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, []);

  const getFilteredAnswers = () => {
    return answers
      .filter((answer: Answer) => {
        const matchesSearch =
          answer.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          answer.description?.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesType = !filterType || answer.type === filterType;
        const matchesCategory =
          !filterCategory || answer.categoryType === filterCategory;
        const matchesStatus = !filterStatus || answer.status === filterStatus;
        return matchesSearch && matchesType && matchesCategory && matchesStatus;
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  };

  const getPaginatedAnswers = () => {
    const filtered = getFilteredAnswers();
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filtered.slice(startIndex, startIndex + itemsPerPage);
  };

  return {
    answers,
    isLoading,
    previewModal,
    setPreviewModal,
    currentPage,
    setCurrentPage,
    searchQuery,
    setSearchQuery,
    filterType,
    setFilterType,
    filterCategory,
    setFilterCategory,
    filterStatus,
    setFilterStatus,
    itemsPerPage,
    getYouTubeEmbedUrl,
    getFilteredAnswers,
    getPaginatedAnswers,
  };
}
