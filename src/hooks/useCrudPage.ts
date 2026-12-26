"use client";

import showToast from "@/lib/toast";
import { Dispatch, SetStateAction, useEffect, useState } from "react";

export interface CrudItem {
  id: string;
}

export interface UseCrudPageReturn<T extends CrudItem, F> {
  items: T[];
  setItems: Dispatch<SetStateAction<T[]>>;
  isLoading: boolean;
  showForm: boolean;
  editingItem: T | null;
  deleteConfirm: { show: boolean; id: string | null };
  formData: F;
  setFormData: Dispatch<SetStateAction<F>>;
  setShowForm: Dispatch<SetStateAction<boolean>>;
  setEditingItem: Dispatch<SetStateAction<T | null>>;
  setDeleteConfirm: Dispatch<SetStateAction<{ show: boolean; id: string | null }>>;
  fetchItems: () => Promise<void>;
  handleDelete: (id: string) => Promise<void>;
  openCreateForm: () => void;
  closeForm: () => void;
}

interface UseCrudPageOptions<F> {
  /** The API base path, e.g. "/api/grades" */
  apiPath: string;
  /** The default (blank) form state used when opening a create form */
  defaultFormData: F;
  /** Human-readable entity name for toast messages (Arabic), e.g. "المرحلة" */
  entityLabel: string;
  /** Optional query params to append to the GET request, e.g. "?gradeId=xxx" */
  queryParams?: string;
}

/**
 * Generic CRUD page state manager for simple admin pages (grades, units, lessons).
 * Handles list fetch, create/edit/delete, and modal state.
 */
export function useCrudPage<T extends CrudItem, F extends object>(
  options: UseCrudPageOptions<F>,
): UseCrudPageReturn<T, F> {
  const { apiPath, defaultFormData, entityLabel, queryParams = "" } = options;

  const [items, setItems] = useState<T[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<T | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    show: boolean;
    id: string | null;
  }>({ show: false, id: null });
  const [formData, setFormData] = useState<F>(defaultFormData);

  const fetchItems = async () => {
    try {
      const res = await fetch(`${apiPath}${queryParams}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setItems(Array.isArray(data) ? data : []);
    } catch {
      showToast.error("حدث خطأ أثناء جلب البيانات");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch(`${apiPath}${queryParams}`);
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (active) {
          setItems(Array.isArray(data) ? data : []);
        }
      } catch {
        if (active) {
          showToast.error("حدث خطأ أثناء جلب البيانات");
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [apiPath, queryParams]);

  const handleDelete = async (id: string) => {
    try {
      const deleteRequest = async () => {
        const res = await fetch(`${apiPath}/${id}`, { method: "DELETE" });
        if (!res.ok) {
          throw new Error(`فشل حذف ${entityLabel}`);
        }
      };

      await showToast.promise(deleteRequest(), {
        loading: "جاري الحذف...",
        success: `تم حذف ${entityLabel}`,
        error: `فشل حذف ${entityLabel}`,
      });
      await fetchItems();
      setDeleteConfirm({ show: false, id: null });
    } catch (error) {
      console.error("Delete error:", error);
    }
  };

  const openCreateForm = () => {
    setEditingItem(null);
    setFormData(defaultFormData);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingItem(null);
    setFormData(defaultFormData);
  };

  return {
    items,
    setItems,
    isLoading,
    showForm,
    editingItem,
    deleteConfirm,
    formData,
    setFormData,
    setShowForm,
    setEditingItem,
    setDeleteConfirm,
    fetchItems,
    handleDelete,
    openCreateForm,
    closeForm,
  };
}
