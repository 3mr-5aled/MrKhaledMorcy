"use client";

import PageHeader from "@/components/admin/PageHeader";
import { GradeNavigationRail } from "@/components/admin/curriculum/GradeNavigationRail";
import { LessonFormModal } from "@/components/admin/lessons/LessonFormModal";
import ConfirmDeleteDialog from "@/components/admin/participants/ConfirmDeleteDialog";
import { useCrudPage } from "@/hooks/useCrudPage";
import { usePinnedGrades } from "@/hooks/usePinnedGrades";
import { groupGradesByStage } from "@/lib/stageGrouping";
import showToast from "@/lib/toast";
import type { Grade, Lesson, Unit } from "@/types/entities";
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

function SortableLessonRow({
  lesson,
  index,
  onEdit,
  onDelete,
}: {
  lesson: Lesson;
  index: number;
  onEdit: (lesson: Lesson) => void;
  onDelete: (id: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: lesson.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
  };

  const answersCount = lesson._count?.answers ?? 0;
  const quizzesCount = lesson._count?.quizzes ?? 0;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200/80 bg-white hover:border-[#1B9AAA]/40 px-4 py-3 shadow-2xs transition-all"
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
          <GripVertical className="h-4 w-4" />
        </button>

        <span className="w-7 h-7 rounded-lg bg-gray-100 text-gray-700 text-xs font-extrabold flex items-center justify-center flex-shrink-0">
          {index + 1}
        </span>

        <div className="flex-1 min-w-0">
          <h4 className="font-extrabold text-[#1A1A1A] text-sm truncate">
            {lesson.name}
          </h4>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-extrabold ${
                answersCount > 0
                  ? "bg-[#06D6A0]/15 text-emerald-700"
                  : "bg-gray-100 text-gray-500"
              }`}
            >
              <FileText className="w-3 h-3" />
              {answersCount} إجابة
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-extrabold ${
                quizzesCount > 0
                  ? "bg-[#EF476F]/10 text-[#EF476F]"
                  : "bg-gray-100 text-gray-500"
              }`}
            >
              <ClipboardList className="w-3 h-3" />
              {quizzesCount} اختبار
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        <Link
          href="/admin/answers/new"
          className="px-2.5 py-1.5 rounded-xl bg-[#06D6A0]/15 text-emerald-800 hover:bg-[#06D6A0] hover:text-white text-xs font-extrabold transition-colors"
          title="إضافة إجابة لهذا الدرس"
        >
          + إجابة
        </Link>
        <button
          type="button"
          onClick={() => onEdit(lesson)}
          className="p-2 rounded-xl bg-[#1B9AAA]/10 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white transition-colors"
          title="تعديل الدرس"
          aria-label={`تعديل ${lesson.name}`}
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(lesson.id)}
          className="p-2 rounded-xl bg-[#EF476F]/10 text-[#EF476F] hover:bg-[#EF476F] hover:text-white transition-colors"
          title="حذف الدرس"
          aria-label={`حذف ${lesson.name}`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function AdminLessonsPageInner() {
  const searchParams = useSearchParams();
  const initialGradeId = searchParams.get("gradeId") || "";
  const initialUnitId = searchParams.get("unitId") || "";

  const {
    items: lessons,
    setItems: setLessons,
    isLoading: loading,
    showForm: showModal,
    editingItem: editingLesson,
    deleteConfirm,
    formData,
    setFormData,
    setShowForm: setShowModal,
    setEditingItem: setEditingLesson,
    setDeleteConfirm,
    fetchItems: fetchLessons,
    handleDelete,
    openCreateForm,
    closeForm,
  } = useCrudPage<Lesson, { name: string; gradeId: string; unitId: string }>({
    apiPath: "/api/lessons",
    defaultFormData: { name: "", gradeId: "", unitId: "" },
    entityLabel: "الدرس",
  });

  const { pinnedIds, isPinned, togglePin } = usePinnedGrades();
  const [units, setUnits] = useState<Unit[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [selectedGradeId, setSelectedGradeId] =
    useState<string>(initialGradeId);
  const [targetUnitId, setTargetUnitId] = useState<string>(initialUnitId);
  const [quickLessonName, setQuickLessonName] = useState("");
  const [isQuickAdding, setIsQuickAdding] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Per-unit collapse map (empty = all expanded by default)
  const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>(
    {},
  );
  const [collapsedOverviewStages, setCollapsedOverviewStages] = useState<
    Record<string, boolean>
  >({});

  // Optional inline add input inside a specific unit card
  const [inlineAddUnitId, setInlineAddUnitId] = useState<string | null>(null);
  const [inlineLessonName, setInlineLessonName] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch("/api/units", { signal: controller.signal }).then((r) =>
        r.ok ? r.json() : [],
      ),
      fetch("/api/grades", { signal: controller.signal }).then((r) =>
        r.ok ? r.json() : [],
      ),
    ])
      .then(([unitsData, gradesData]) => {
        if (controller.signal.aborted) return;
        setUnits(Array.isArray(unitsData) ? unitsData : []);
        setGrades(Array.isArray(gradesData) ? gradesData : []);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        showToast.error("حدث خطأ أثناء جلب المراحل والوحدات");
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

  const gradeUnits = useMemo(
    () =>
      selectedGradeId
        ? units
            .filter((u) => u.gradeId === selectedGradeId)
            .sort((a, b) => a.order - b.order)
        : [],
    [units, selectedGradeId],
  );

  // Resolve effective selected unit for the top quick-add bar without needing effect setState
  const effectiveTargetUnitId = gradeUnits.some((u) => u.id === targetUnitId)
    ? targetUnitId
    : (gradeUnits[0]?.id ?? "");

  const getLessonCountForGrade = (gradeId: string) => {
    const unitIds = new Set(
      units.filter((u) => u.gradeId === gradeId).map((u) => u.id),
    );
    return lessons.filter((l) => unitIds.has(l.unitId)).length;
  };

  const handleSelectGrade = (gradeId: string) => {
    setSelectedGradeId(gradeId);
    setInlineAddUnitId(null);
    setInlineLessonName("");
    const firstUnit = units
      .filter((u) => u.gradeId === gradeId)
      .sort((a, b) => a.order - b.order)[0];
    setTargetUnitId(firstUnit?.id || "");
  };

  const allUnitsCollapsed =
    gradeUnits.length > 0 &&
    gradeUnits.every((u) => Boolean(collapsedUnits[u.id]));

  const toggleAllUnits = () => {
    if (allUnitsCollapsed) {
      setCollapsedUnits({});
    } else {
      const next: Record<string, boolean> = {};
      for (const u of gradeUnits) next[u.id] = true;
      setCollapsedUnits(next);
    }
  };

  const handleDragEnd = async (event: DragEndEvent, unitId: string) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !unitId) return;

    const unitLessons = lessons
      .filter((l) => l.unitId === unitId)
      .sort((a, b) => a.order - b.order);
    const oldIndex = unitLessons.findIndex((l) => l.id === active.id);
    const newIndex = unitLessons.findIndex((l) => l.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const newOrder = arrayMove(unitLessons, oldIndex, newIndex).map(
      (lesson, index) => ({ ...lesson, order: index }),
    );

    setLessons((prev) => {
      const otherLessons = prev.filter((l) => l.unitId !== unitId);
      return [...otherLessons, ...newOrder];
    });

    try {
      const persistOrder = async () => {
        const responses = await Promise.all(
          newOrder.map((lesson, index) =>
            fetch(`/api/lessons/${lesson.id}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ order: index }),
            }),
          ),
        );
        if (responses.some((res) => !res.ok)) {
          throw new Error("Failed to update lesson order");
        }
      };

      await showToast.promise(persistOrder(), {
        loading: "جاري تحديث الترتيب...",
        success: "تم تحديث الترتيب بنجاح",
        error: "فشل تحديث الترتيب",
      });

      fetchLessons();
    } catch {
      fetchLessons();
    }
  };

  const createLessonInUnit = async (name: string, unitId: string) => {
    const unitLessons = lessons.filter((l) => l.unitId === unitId);
    const maxOrder =
      unitLessons.length > 0
        ? Math.max(...unitLessons.map((l) => l.order))
        : -1;

    const response = await fetch("/api/lessons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        unitId,
        order: maxOrder + 1,
      }),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error || "حدث خطأ أثناء إضافة الدرس");
    }
    return payload;
  };

  const handleTopQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveTargetUnitId || !quickLessonName.trim() || isQuickAdding) {
      return;
    }

    setIsQuickAdding(true);
    try {
      await createLessonInUnit(quickLessonName, effectiveTargetUnitId);
      setQuickLessonName("");
      // Auto-expand the unit where the new lesson was added
      setCollapsedUnits((prev) => ({
        ...prev,
        [effectiveTargetUnitId]: false,
      }));
      showToast.success("تم إضافة الدرس بنجاح");
      fetchLessons();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    } finally {
      setIsQuickAdding(false);
    }
  };

  const handleInlineUnitQuickAdd = async (
    e: React.FormEvent,
    unitId: string,
  ) => {
    e.preventDefault();
    if (!inlineLessonName.trim() || isQuickAdding) return;

    setIsQuickAdding(true);
    try {
      await createLessonInUnit(inlineLessonName, unitId);
      setInlineLessonName("");
      setCollapsedUnits((prev) => ({ ...prev, [unitId]: false }));
      showToast.success("تم إضافة الدرس بنجاح");
      fetchLessons();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    } finally {
      setIsQuickAdding(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.unitId) {
      showToast.error("يرجى ملء جميع الحقول");
      return;
    }

    try {
      if (editingLesson) {
        const response = await fetch(`/api/lessons/${editingLesson.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formData.name.trim(),
            unitId: formData.unitId,
            order: editingLesson.order,
          }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(payload.error || "حدث خطأ أثناء تحديث الدرس");
        }
        showToast.success("تم تحديث الدرس");
      } else {
        await createLessonInUnit(formData.name, formData.unitId);
        showToast.success("تم إضافة الدرس");
      }

      closeForm();
      fetchLessons();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "حدث خطأ");
    }
  };

  const handleEdit = (lesson: Lesson) => {
    setEditingLesson(lesson);
    const gradeId =
      lesson.unit?.gradeId ||
      units.find((u) => u.id === lesson.unitId)?.gradeId ||
      "";
    setFormData({
      name: lesson.name,
      gradeId,
      unitId: lesson.unitId,
    });
    setShowModal(true);
  };

  const handleOpenCreateModal = () => {
    openCreateForm();
    if (selectedGradeId) {
      setFormData({
        name: "",
        gradeId: selectedGradeId,
        unitId: effectiveTargetUnitId,
      });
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

  const lessonToDelete = deleteConfirm.id
    ? lessons.find((l) => l.id === deleteConfirm.id)
    : null;

  const renderGradeOverviewCard = (grade: Grade) => {
    const gUnits = units
      .filter((u) => u.gradeId === grade.id)
      .sort((a, b) => a.order - b.order);
    const gUnitIds = new Set(gUnits.map((u) => u.id));
    const gLessons = lessons.filter((l) => gUnitIds.has(l.unitId));
    const pinned = isPinned(grade.id);

    return (
      <div
        key={grade.id}
        onClick={() => handleSelectGrade(grade.id)}
        className="group p-4 rounded-2xl bg-gray-50/70 hover:bg-white border border-gray-200/80 hover:border-[#1B9AAA]/45 hover:shadow-md text-right transition-all cursor-pointer space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-8 h-8 rounded-full text-white text-xs font-extrabold flex items-center justify-center flex-shrink-0 shadow-xs"
              style={{ backgroundColor: grade.color || "#1B9AAA" }}
              title={`${gLessons.length} درس`}
            >
              {gLessons.length}
            </span>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm text-[#1A1A1A] group-hover:text-[#1B9AAA] transition-colors truncate">
                {grade.name}
              </h3>
              <p className="text-[11px] text-gray-500">
                {gUnits.length} وحدة • {gLessons.length} درس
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
          {gUnits.length > 0
            ? gUnits.map((u) => u.name).join(" • ")
            : "لا توجد وحدات بعد — أضف وحدة أولاً"}
        </p>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex justify-between items-center">
          <div className="space-y-2">
            <div className="h-8 bg-gray-200 rounded-xl w-32" />
            <div className="h-4 bg-gray-200 rounded-xl w-64" />
          </div>
          <div className="h-12 bg-gray-200 rounded-xl w-36" />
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
        title="الدروس"
        description="اختر المرحلة الدراسية لتصفح دروس كل وحدة (قابلة للطي والفتح) وإضافة الدروس مباشرة"
        action={
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="px-5 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold hover:shadow-lg transition-all inline-flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span>إضافة درس جديد</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Shared Stage/Grade Navigation Rail with Pinned Grades */}
        <GradeNavigationRail
          grades={grades}
          selectedGradeId={selectedGradeId}
          onSelectGrade={handleSelectGrade}
          getCount={getLessonCountForGrade}
          totalCount={lessons.length}
          pinnedIds={pinnedIds}
          onTogglePin={togglePin}
        />

        {/* Main Workspace (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          {selectedGrade ? (
            <div className="space-y-4">
              {/* Selected Grade Header + Quick-Add Lesson targeting any Unit */}
              <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleSelectGrade("")}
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
                        {selectedGrade.stage} • {gradeUnits.length} وحدة •{" "}
                        {getLessonCountForGrade(selectedGrade.id)} درس
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {gradeUnits.length > 1 && (
                      <button
                        type="button"
                        onClick={toggleAllUnits}
                        className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-extrabold text-gray-700 transition-colors"
                      >
                        {allUnitsCollapsed
                          ? "فتح كل الوحدات"
                          : "طي كل الوحدات"}
                      </button>
                    )}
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
                </div>

                {/* Quick-Add Lesson Bar with Unit Target Selector */}
                {gradeUnits.length > 0 ? (
                  <form
                    onSubmit={handleTopQuickAdd}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-2xl bg-gray-50 border border-gray-200"
                  >
                    <select
                      value={effectiveTargetUnitId}
                      onChange={(e) => setTargetUnitId(e.target.value)}
                      className="sm:col-span-4 px-3.5 py-2.5 bg-white rounded-xl text-xs font-extrabold text-[#1A1A1A] border border-gray-200 outline-none focus:ring-2 focus:ring-[#1B9AAA]"
                      aria-label="اختر الوحدة المراد إضافة الدرس تحتها"
                    >
                      {gradeUnits.map((unit) => (
                        <option key={unit.id} value={unit.id}>
                          {unit.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={quickLessonName}
                      onChange={(e) => setQuickLessonName(e.target.value)}
                      placeholder="اكتب اسم الدرس الجديد لإضافته تحت الوحدة المختارة..."
                      className="sm:col-span-5 px-3.5 py-2.5 bg-white rounded-xl text-sm font-semibold border border-gray-200 outline-none focus:ring-2 focus:ring-[#1B9AAA]"
                      disabled={isQuickAdding}
                    />
                    <button
                      type="submit"
                      disabled={
                        !effectiveTargetUnitId ||
                        !quickLessonName.trim() ||
                        isQuickAdding
                      }
                      className="sm:col-span-3 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 hover:shadow-md transition-all disabled:opacity-50"
                    >
                      {isQuickAdding ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      <span>إضافة سريعة</span>
                    </button>
                  </form>
                ) : (
                  <div className="p-4 rounded-2xl bg-gray-50 border border-dashed border-gray-200 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs font-bold text-gray-500">
                      لا توجد وحدات في {selectedGrade.name} بعد — أضف وحدة أولاً
                      لتتمكن من إضافة الدروس.
                    </p>
                    <Link
                      href={`/admin/units?gradeId=${encodeURIComponent(selectedGrade.id)}`}
                      className="px-4 py-2 rounded-xl bg-[#1B9AAA] text-white text-xs font-extrabold hover:bg-[#15818f] transition-colors"
                    >
                      إضافة وحدة الآن
                    </Link>
                  </div>
                )}
              </section>

              {/* Collapsible Unit Groups with Lessons & Direct Per-Unit Add */}
              {gradeUnits.map((unit) => {
                const unitLessons = lessons
                  .filter((l) => l.unitId === unit.id)
                  .sort((a, b) => a.order - b.order);
                const collapsed = Boolean(collapsedUnits[unit.id]);
                const isSelectedTarget = effectiveTargetUnitId === unit.id;
                const showInlineAdd = inlineAddUnitId === unit.id;

                return (
                  <section
                    key={unit.id}
                    className={`bg-white rounded-3xl border shadow-sm overflow-hidden transition-all ${
                      isSelectedTarget
                        ? "border-[#1B9AAA]/45 ring-1 ring-[#1B9AAA]/15"
                        : "border-gray-100"
                    }`}
                  >
                    {/* Collapsible Unit Header */}
                    <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 bg-white hover:bg-gray-50/70 transition-colors">
                      <button
                        type="button"
                        onClick={() => {
                          setTargetUnitId(unit.id);
                          setCollapsedUnits((prev) => ({
                            ...prev,
                            [unit.id]: !prev[unit.id],
                          }));
                        }}
                        aria-expanded={!collapsed}
                        className="flex-1 min-w-0 flex items-center gap-3 text-right"
                      >
                        <span className="w-9 h-9 rounded-xl bg-[#1B9AAA]/12 text-[#1B9AAA] flex items-center justify-center flex-shrink-0">
                          <Layers className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-extrabold text-[#1A1A1A] text-sm sm:text-base truncate">
                              {unit.name}
                            </h3>
                            <span className="px-2.5 py-0.5 rounded-full bg-[#1B9AAA]/10 text-[#1B9AAA] text-xs font-extrabold">
                              {unitLessons.length} درس
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-500 mt-0.5">
                            {collapsed
                              ? "اضغط لفتح وعرض الدروس"
                              : "اسحب الدروس لإعادة ترتيبها داخل الوحدة"}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setTargetUnitId(unit.id);
                            setCollapsedUnits((prev) => ({
                              ...prev,
                              [unit.id]: false,
                            }));
                            setInlineAddUnitId(
                              showInlineAdd ? null : unit.id,
                            );
                            setInlineLessonName("");
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 transition-colors ${
                            showInlineAdd
                              ? "bg-[#1B9AAA] text-white"
                              : "bg-[#1B9AAA]/10 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white"
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة درس هنا</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedUnits((prev) => ({
                              ...prev,
                              [unit.id]: !prev[unit.id],
                            }))
                          }
                          className="w-8 h-8 rounded-xl bg-gray-100 text-gray-600 hover:bg-gray-200 flex items-center justify-center transition-colors"
                          aria-label={collapsed ? "فتح الوحدة" : "طي الوحدة"}
                        >
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              collapsed ? "" : "rotate-180"
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Expanded Unit Body */}
                    {!collapsed && (
                      <div className="px-5 pb-5 pt-3 border-t border-gray-100 bg-gray-50/40 space-y-3">
                        {/* Per-unit Inline Quick Add */}
                        {showInlineAdd && (
                          <form
                            onSubmit={(e) =>
                              handleInlineUnitQuickAdd(e, unit.id)
                            }
                            className="flex flex-col sm:flex-row gap-2 p-2 rounded-2xl bg-white border-2 border-[#1B9AAA]/30 shadow-2xs"
                          >
                            <input
                              type="text"
                              autoFocus
                              value={inlineLessonName}
                              onChange={(e) =>
                                setInlineLessonName(e.target.value)
                              }
                              placeholder={`اسم الدرس الجديد تحت «${unit.name}»...`}
                              className="flex-1 px-3.5 py-2 bg-gray-50 focus:bg-white rounded-xl text-sm font-semibold border border-gray-200 outline-none focus:ring-2 focus:ring-[#1B9AAA]"
                              disabled={isQuickAdding}
                            />
                            <div className="flex items-center gap-1.5">
                              <button
                                type="submit"
                                disabled={
                                  !inlineLessonName.trim() || isQuickAdding
                                }
                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white text-xs font-extrabold inline-flex items-center gap-1 disabled:opacity-50"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>حفظ</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setInlineAddUnitId(null)}
                                className="px-3 py-2 rounded-xl bg-gray-100 text-gray-600 text-xs font-bold hover:bg-gray-200"
                              >
                                إلغاء
                              </button>
                            </div>
                          </form>
                        )}

                        {unitLessons.length > 0 ? (
                          <DndContext
                            sensors={sensors}
                            collisionDetection={closestCenter}
                            onDragEnd={(event) =>
                              handleDragEnd(event, unit.id)
                            }
                          >
                            <SortableContext
                              items={unitLessons.map((l) => l.id)}
                              strategy={verticalListSortingStrategy}
                            >
                              <div className="space-y-2">
                                {unitLessons.map((lesson, idx) => (
                                  <SortableLessonRow
                                    key={lesson.id}
                                    lesson={lesson}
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
                          <div className="py-6 text-center rounded-2xl bg-white border border-dashed border-gray-200">
                            <BookOpen className="w-6 h-6 text-gray-300 mx-auto mb-1" />
                            <p className="text-xs font-bold text-gray-400">
                              لا توجد دروس في هذه الوحدة بعد — اضغط «إضافة درس
                              هنا» لإضافة أول درس
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Pinned Grades Overview Section */}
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
                const stageLessonCount = stageGrades.reduce(
                  (sum, g) => sum + getLessonCountForGrade(g.id),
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
                          {stageLessonCount} درس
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
        <LessonFormModal
          isEditing={Boolean(editingLesson)}
          formData={formData}
          setFormData={setFormData}
          grades={grades}
          units={units}
          onSubmit={handleSubmit}
          onClose={closeForm}
        />
      )}

      {deleteConfirm.show && lessonToDelete && (
        <ConfirmDeleteDialog
          title="حذف الدرس نهائياً؟"
          description="سيتم حذف هذا الدرس وجميع الإجابات المرتبطة به نهائياً ولا يمكن التراجع عن هذا الإجراء."
          details={[
            { label: "الدرس", value: lessonToDelete.name },
            {
              label: "المحتوى المرتبط",
              value: `${lessonToDelete._count?.answers ?? 0} إجابة • ${lessonToDelete._count?.quizzes ?? 0} اختبار`,
            },
          ]}
          confirmLabel="احذف الدرس"
          isDeleting={isDeleting}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteConfirm({ show: false, id: null })}
        />
      )}
    </div>
  );
}

export default function AdminLessonsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-[#1B9AAA]" />
        </div>
      }
    >
      <AdminLessonsPageInner />
    </Suspense>
  );
}
