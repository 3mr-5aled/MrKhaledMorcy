"use client";

import PageHeader from "@/components/admin/PageHeader";
import { GradeNavigationRail } from "@/components/admin/curriculum/GradeNavigationRail";
import ConfirmDeleteDialog from "@/components/admin/participants/ConfirmDeleteDialog";
import { UnitFormModal } from "@/components/admin/units/UnitFormModal";
import { useCrudPage } from "@/hooks/useCrudPage";
import { usePinnedGrades } from "@/hooks/usePinnedGrades";
import { groupGradesByStage } from "@/lib/stageGrouping";
import showToast from "@/lib/toast";
import type { Grade, Unit } from "@/types/entities";
import {
  closestCenter,
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ClipboardList,
  FileText,
  GripVertical,
  Layers,
  Loader2,
  Pencil,
  Pin,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

function SortableUnitRow({
  unit,
  index,
  onEdit,
  onDelete,
}: {
  unit: Unit;
  index: number;
  onEdit: (unit: Unit) => void;
  onDelete: (id: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: unit.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200/80 bg-gray-50/60 hover:bg-white hover:border-[#1B9AAA]/40 p-4 shadow-2xs hover:shadow-sm transition-all"
    >
      <div className="flex flex-1 items-center gap-3 min-w-0">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab touch-none text-gray-400 hover:text-gray-600 active:cursor-grabbing p-1 flex-shrink-0"
          title="اسحب لإعادة الترتيب"
          aria-label="اسحب لإعادة الترتيب"
        >
          <GripVertical className="h-5 w-5" />
        </button>

        <span className="w-8 h-8 rounded-xl bg-white border border-gray-200 text-xs font-extrabold text-gray-700 flex items-center justify-center flex-shrink-0">
          {index + 1}
        </span>

        <div className="flex-1 min-w-0">
          <h3 className="font-extrabold text-[#1A1A1A] text-sm sm:text-base truncate">
            {unit.name}
          </h3>
          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#1B9AAA]/10 text-[#1B9AAA] text-xs font-extrabold">
              <BookOpen className="w-3.5 h-3.5" />
              {unit._count?.lessons ?? 0} درس
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#06D6A0]/15 text-emerald-700 text-xs font-extrabold">
              <FileText className="w-3.5 h-3.5" />
              {unit._count?.answers ?? 0} إجابة
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#EF476F]/10 text-[#EF476F] text-xs font-extrabold">
              <ClipboardList className="w-3.5 h-3.5" />
              {unit._count?.quizzes ?? 0} اختبار
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        <Link
          href={`/admin/lessons?gradeId=${encodeURIComponent(unit.gradeId)}&unitId=${encodeURIComponent(unit.id)}`}
          className="px-3 py-2 rounded-xl bg-[#1B9AAA]/10 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>الدروس</span>
        </Link>
        <button
          type="button"
          onClick={() => onEdit(unit)}
          className="p-2 rounded-xl bg-gray-100 text-gray-700 hover:bg-[#1B9AAA] hover:text-white transition-colors"
          title="تعديل الوحدة"
          aria-label={`تعديل ${unit.name}`}
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(unit.id)}
          className="p-2 rounded-xl bg-[#EF476F]/10 text-[#EF476F] hover:bg-[#EF476F] hover:text-white transition-colors"
          title="حذف الوحدة"
          aria-label={`حذف ${unit.name}`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function AdminUnitsPageInner() {
  const searchParams = useSearchParams();
  const initialGradeId = searchParams.get("gradeId") || "";

  const {
    items: units,
    setItems: setUnits,
    isLoading: loading,
    showForm: showModal,
    editingItem: editingUnit,
    deleteConfirm,
    formData,
    setFormData,
    setShowForm: setShowModal,
    setEditingItem: setEditingUnit,
    setDeleteConfirm,
    fetchItems: fetchUnits,
    handleDelete,
    openCreateForm,
    closeForm,
  } = useCrudPage<Unit, { name: string; gradeId: string }>({
    apiPath: "/api/units",
    defaultFormData: { name: "", gradeId: "" },
    entityLabel: "الوحدة",
  });

  const { pinnedIds, isPinned, togglePin } = usePinnedGrades();
  const [grades, setGrades] = useState<Grade[]>([]);
  const [selectedGradeId, setSelectedGradeId] = useState<string>(initialGradeId);
  const [quickUnitName, setQuickUnitName] = useState("");
  const [isQuickAdding, setIsQuickAdding] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [collapsedOverviewStages, setCollapsedOverviewStages] = useState<
    Record<string, boolean>
  >({});

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/grades", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data)) {
          setGrades(data);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        showToast.error("حدث خطأ أثناء جلب المراحل الدراسية");
      });
    return () => controller.abort();
  }, []);

  const stageGroups = useMemo(() => groupGradesByStage(grades), [grades]);
  const selectedGrade = useMemo(
    () => grades.find((g) => g.id === selectedGradeId) ?? null,
    [grades, selectedGradeId],
  );
  const pinnedGrades = useMemo(() => {
    const byId = new Map(grades.map((g) => [g.id, g]));
    return pinnedIds
      .map((id) => byId.get(id))
      .filter((g): g is Grade => Boolean(g));
  }, [grades, pinnedIds]);

  const selectedGradeUnits = useMemo(
    () =>
      selectedGradeId
        ? units
            .filter((u) => u.gradeId === selectedGradeId)
            .sort((a, b) => a.order - b.order)
        : [],
    [units, selectedGradeId],
  );

  const handleDragEnd = async (event: DragEndEvent, gradeId: string) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !gradeId) return;

    const gradeUnits = units
      .filter((u) => u.gradeId === gradeId)
      .sort((a, b) => a.order - b.order);
    const oldIndex = gradeUnits.findIndex((u) => u.id === active.id);
    const newIndex = gradeUnits.findIndex((u) => u.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const newOrder = arrayMove(gradeUnits, oldIndex, newIndex).map(
      (unit, index) => ({ ...unit, order: index }),
    );

    setUnits((prev) => {
      const otherUnits = prev.filter((u) => u.gradeId !== gradeId);
      return [...otherUnits, ...newOrder];
    });

    try {
      const persistOrder = async () => {
        const responses = await Promise.all(
          newOrder.map((unit, index) =>
            fetch(`/api/units/${unit.id}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ order: index }),
            }),
          ),
        );
        if (responses.some((res) => !res.ok)) {
          throw new Error("Failed to update unit order");
        }
      };

      await showToast.promise(persistOrder(), {
        loading: "جاري تحديث الترتيب...",
        success: "تم تحديث الترتيب بنجاح",
        error: "فشل تحديث الترتيب",
      });

      fetchUnits();
    } catch {
      fetchUnits();
    }
  };

  const createUnitForGrade = async (name: string, gradeId: string) => {
    const gradeUnits = units.filter((u) => u.gradeId === gradeId);
    const maxOrder =
      gradeUnits.length > 0 ? Math.max(...gradeUnits.map((u) => u.order)) : -1;

    const response = await fetch("/api/units", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        gradeId,
        order: maxOrder + 1,
      }),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error || "حدث خطأ أثناء إضافة الوحدة");
    }
    return payload;
  };

  const handleQuickAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGradeId || !quickUnitName.trim() || isQuickAdding) return;

    setIsQuickAdding(true);
    try {
      await createUnitForGrade(quickUnitName, selectedGradeId);
      setQuickUnitName("");
      showToast.success("تم إضافة الوحدة بنجاح");
      fetchUnits();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    } finally {
      setIsQuickAdding(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.gradeId) {
      showToast.error("يرجى ملء جميع الحقول");
      return;
    }

    try {
      if (editingUnit) {
        const response = await fetch(`/api/units/${editingUnit.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formData.name.trim(),
            gradeId: formData.gradeId,
            order: editingUnit.order,
          }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(payload.error || "حدث خطأ أثناء تحديث الوحدة");
        }
        showToast.success("تم تحديث الوحدة");
      } else {
        await createUnitForGrade(formData.name, formData.gradeId);
        showToast.success("تم إضافة الوحدة");
      }

      closeForm();
      fetchUnits();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    }
  };

  const handleEdit = (unit: Unit) => {
    setEditingUnit(unit);
    setFormData({
      name: unit.name,
      gradeId: unit.gradeId,
    });
    setShowModal(true);
  };

  const handleOpenCreateModal = () => {
    openCreateForm();
    if (selectedGradeId) {
      setFormData({ name: "", gradeId: selectedGradeId });
    }
  };

  const confirmDelete = async () => {
    if (!deleteConfirm.id || isDeleting) return;
    setIsDeleting(true);
    try {
      await handleDelete(deleteConfirm.id);
    } finally {
      setIsDeleting(false);
    }
  };

  const unitToDelete = deleteConfirm.id
    ? units.find((u) => u.id === deleteConfirm.id)
    : null;

  const renderGradeOverviewCard = (grade: Grade) => {
    const gradeUnits = units
      .filter((u) => u.gradeId === grade.id)
      .sort((a, b) => a.order - b.order);
    const totalLessons = gradeUnits.reduce(
      (sum, u) => sum + (u._count?.lessons ?? 0),
      0,
    );
    const totalAnswers = gradeUnits.reduce(
      (sum, u) => sum + (u._count?.answers ?? 0),
      0,
    );
    const pinned = isPinned(grade.id);

    return (
      <div
        key={grade.id}
        onClick={() => setSelectedGradeId(grade.id)}
        className="group p-4 rounded-2xl bg-gray-50/70 hover:bg-white border border-gray-200/80 hover:border-[#1B9AAA]/45 hover:shadow-md text-right transition-all cursor-pointer space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-8 h-8 rounded-full text-white text-xs font-extrabold flex items-center justify-center flex-shrink-0 shadow-xs"
              style={{ backgroundColor: grade.color || "#1B9AAA" }}
              title={`${gradeUnits.length} وحدة`}
            >
              {gradeUnits.length}
            </span>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm text-[#1A1A1A] group-hover:text-[#1B9AAA] transition-colors truncate">
                {grade.name}
              </h3>
              <p className="text-[11px] text-gray-500">
                {gradeUnits.length} وحدة • {totalLessons} درس • {totalAnswers}{" "}
                إجابة
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              togglePin(grade.id);
            }}
            className={`p-1.5 rounded-lg transition-colors flex-shrink-0 ${
              pinned
                ? "text-amber-600 bg-[#FFC43D]/25 hover:bg-[#FFC43D]/40"
                : "text-gray-300 hover:text-amber-600 hover:bg-[#FFC43D]/20"
            }`}
            title={pinned ? "إلغاء تثبيت المرحلة" : "تثبيت للوصول السريع"}
            aria-label={
              pinned ? `إلغاء تثبيت ${grade.name}` : `تثبيت ${grade.name}`
            }
          >
            <Pin className={`w-4 h-4 ${pinned ? "fill-current" : ""}`} />
          </button>
        </div>

        <p className="text-xs text-gray-500 truncate pt-2 border-t border-gray-200/70">
          {gradeUnits.length > 0
            ? gradeUnits.map((u) => u.name).join(" • ")
            : "اضغط لإضافة أول وحدة لهذا الصف"}
        </p>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex justify-between items-center">
          <div className="space-y-2">
            <div className="h-8 bg-gray-200 rounded-xl w-44" />
            <div className="h-4 bg-gray-200 rounded-xl w-64" />
          </div>
          <div className="h-12 bg-gray-200 rounded-xl w-40" />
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
        title="الوحدات الدراسية"
        description="اختر المرحلة الدراسية لإدارة وحداتها أو ثبّت المراحل التي تعمل عليها باستمرار"
        action={
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="px-5 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold hover:shadow-lg transition-all inline-flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span>إضافة وحدة جديدة</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Shared Stage/Grade Navigation Rail with Pinned Grades */}
        <GradeNavigationRail
          grades={grades}
          selectedGradeId={selectedGradeId}
          onSelectGrade={setSelectedGradeId}
          getCount={(gradeId) =>
            units.filter((u) => u.gradeId === gradeId).length
          }
          totalCount={units.length}
          pinnedIds={pinnedIds}
          onTogglePin={togglePin}
        />

        {/* Main Workspace (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          {selectedGrade ? (
            <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-5">
              {/* Selected Grade Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedGradeId("")}
                    className="p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 flex-shrink-0 transition-colors"
                    title="عرض جميع المراحل"
                    aria-label="العودة لجميع المراحل"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <span
                    className="w-11 h-11 rounded-full text-white font-extrabold flex items-center justify-center shadow-xs flex-shrink-0"
                    style={{
                      backgroundColor: selectedGrade.color || "#1B9AAA",
                    }}
                  >
                    {selectedGrade.order}
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-lg font-extrabold text-[#1A1A1A] truncate">
                      {selectedGrade.name}
                    </h2>
                    <p className="text-xs text-gray-500">
                      {selectedGrade.stage} • {selectedGradeUnits.length} وحدة
                      (اسحب لإعادة الترتيب)
                    </p>
                  </div>
                </div>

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
                    {isPinned(selectedGrade.id)
                      ? "مثبتة بالأعلى"
                      : "تثبيت المرحلة"}
                  </span>
                </button>
              </div>

              {/* Inline Quick-Add Unit Bar */}
              <form
                onSubmit={handleQuickAddUnit}
                className="flex flex-col sm:flex-row gap-2 p-2.5 rounded-2xl bg-gray-50 border border-gray-200"
              >
                <input
                  type="text"
                  value={quickUnitName}
                  onChange={(e) => setQuickUnitName(e.target.value)}
                  placeholder={`اكتب اسم وحدة جديدة لـ ${selectedGrade.name}...`}
                  className="flex-1 px-4 py-2.5 bg-white rounded-xl text-sm font-semibold border border-gray-200 outline-none focus:ring-2 focus:ring-[#1B9AAA]"
                  disabled={isQuickAdding}
                />
                <button
                  type="submit"
                  disabled={!quickUnitName.trim() || isQuickAdding}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 hover:shadow-md transition-all disabled:opacity-50"
                >
                  {isQuickAdding ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  <span>إضافة سريعة</span>
                </button>
              </form>

              {/* Draggable Units List */}
              {selectedGradeUnits.length > 0 ? (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={(event) => handleDragEnd(event, selectedGrade.id)}
                >
                  <SortableContext
                    items={selectedGradeUnits.map((u) => u.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-2.5">
                      {selectedGradeUnits.map((unit, idx) => (
                        <SortableUnitRow
                          key={unit.id}
                          unit={unit}
                          index={idx}
                          onEdit={handleEdit}
                          onDelete={(id) =>
                            setDeleteConfirm({ show: true, id })
                          }
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              ) : (
                <div className="py-12 text-center space-y-2 rounded-2xl bg-gray-50/70 border border-dashed border-gray-200">
                  <Layers className="w-8 h-8 text-gray-300 mx-auto" />
                  <p className="text-sm font-bold text-gray-500">
                    لا توجد وحدات مضافة لـ {selectedGrade.name} بعد
                  </p>
                  <p className="text-xs text-gray-400">
                    اكتب اسم الوحدة في شريط الإضافة السريعة أعلاه لإضافتها فوراً.
                  </p>
                </div>
              )}
            </section>
          ) : (
            <div className="space-y-5">
              {/* Pinned Grades Overview Section (when any pinned) */}
              {pinnedGrades.length > 0 && (
                <section className="bg-white rounded-3xl border border-[#FFC43D]/45 shadow-sm p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                      <span className="w-8 h-8 rounded-xl bg-[#FFC43D]/25 text-amber-800 flex items-center justify-center">
                        <Pin className="w-4 h-4 fill-current" />
                      </span>
                      <h2 className="font-extrabold text-[#1A1A1A] text-base">
                        المراحل المثبتة (وصول سريع)
                      </h2>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FFC43D]/20 text-amber-900 text-xs font-extrabold">
                      {pinnedGrades.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {pinnedGrades.map((grade) =>
                      renderGradeOverviewCard(grade),
                    )}
                  </div>
                </section>
              )}

              {/* Stage-Grouped Collapsible Overview */}
              {stageGroups.map(({ stage, meta, items: stageGrades }) => {
                const collapsed = Boolean(collapsedOverviewStages[stage]);
                const stageUnitCount = stageGrades.reduce(
                  (sum, g) =>
                    sum + units.filter((u) => u.gradeId === g.id).length,
                  0,
                );

                return (
                  <section
                    key={stage}
                    className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedOverviewStages((prev) => ({
                          ...prev,
                          [stage]: !prev[stage],
                        }))
                      }
                      aria-expanded={!collapsed}
                      className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-gray-50/70 transition-colors text-right"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3 h-3 rounded-full flex-shrink-0"
                          style={{ backgroundColor: meta.dotColor }}
                        />
                        <h2 className="font-extrabold text-[#1A1A1A] text-base">
                          {stage}
                        </h2>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${meta.badgeClass}`}
                        >
                          {stageUnitCount} وحدة
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-5 h-5 text-gray-400 transition-transform ${
                          collapsed ? "" : "rotate-180"
                        }`}
                      />
                    </button>

                    {!collapsed && (
                      <div className="px-5 pb-5 pt-2 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {stageGrades.map((grade) =>
                          renderGradeOverviewCard(grade),
                        )}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <UnitFormModal
          isEditing={Boolean(editingUnit)}
          formData={formData}
          setFormData={setFormData}
          grades={grades}
          onSubmit={handleSubmit}
          onClose={closeForm}
        />
      )}

      {deleteConfirm.show && unitToDelete && (
        <ConfirmDeleteDialog
          title="حذف الوحدة نهائياً؟"
          description="سيتم حذف هذه الوحدة وجميع الدروس والإجابات المرتبطة بها نهائياً ولا يمكن التراجع عن هذا الإجراء."
          details={[
            { label: "الوحدة", value: unitToDelete.name },
            {
              label: "المحتوى المرتبط",
              value: `${unitToDelete._count?.lessons ?? 0} درس • ${unitToDelete._count?.answers ?? 0} إجابة`,
            },
          ]}
          confirmLabel="احذف الوحدة"
          isDeleting={isDeleting}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteConfirm({ show: false, id: null })}
        />
      )}
    </div>
  );
}

export default function AdminUnitsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-[#1B9AAA]" />
        </div>
      }
    >
      <AdminUnitsPageInner />
    </Suspense>
  );
}
