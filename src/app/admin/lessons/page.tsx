"use client";

import PageHeader from "@/components/admin/PageHeader";
import { useCrudPage } from "@/hooks/useCrudPage";
import showToast from "@/lib/toast";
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
import { useEffect, useState } from "react";
import type { Grade, Lesson, Unit } from "@/types/entities";
import { Pencil, Trash2, Plus, GripVertical, AlertTriangle, X } from "lucide-react";

function SortableLessonItem({
  lesson,
  onEdit,
  onDelete,
}: {
  lesson: Lesson;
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
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center justify-between rounded-2xl border border-gray-100 bg-white p-4 shadow-sm hover:shadow-md transition-all duration-300"
    >
      <div className="flex flex-1 items-center gap-3">
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab touch-none text-gray-400 hover:text-gray-600 active:cursor-grabbing p-1"
          title="اسحب لإعادة الترتيب"
        >
          <GripVertical className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <h3 className="font-bold text-gray-900">{lesson.name}</h3>
          <p className="text-sm text-gray-500 mt-0.5 font-semibold">
            {lesson.unit?.grade?.name} • {lesson.unit?.name} •{" "}
            {lesson._count?.answers || 0} إجابة
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={() => onEdit(lesson)}
          className="text-[#1B9AAA] hover:text-[#06D6A0] transition-colors p-1"
          title="تعديل"
        >
          <Pencil className="h-5 w-5" />
        </button>
        <button
          onClick={() => onDelete(lesson.id)}
          className="text-[#EF476F] hover:text-red-600 transition-colors p-1"
          title="حذف"
        >
          <Trash2 className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}

export default function AdminLessonsPage() {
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

  const [units, setUnits] = useState<Unit[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [selectedGradeFilter, setSelectedGradeFilter] = useState<string>("");
  const [selectedUnitFilter, setSelectedUnitFilter] = useState<string>("");

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  useEffect(() => {
    Promise.all([
      fetch("/api/units").then((res) => res.json()),
      fetch("/api/grades").then((res) => res.json()),
    ])
      .then(([unitsData, gradesData]) => {
        setUnits(unitsData);
        setGrades(gradesData);
      })
      .catch(() => showToast.error("حدث خطأ أثناء جلب المراحل والوحدات"));
  }, []);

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

    // Optimistically update UI for this unit only
    setLessons((prev) => {
      const otherLessons = prev.filter((l) => l.unitId !== unitId);
      return [...otherLessons, ...newOrder];
    });

    // Update server for this unit's lessons only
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
      fetchLessons(); // Revert on error
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.unitId) {
      showToast.error("يرجى ملء جميع الحقول");
      return;
    }

    try {
      const method = editingLesson ? "PUT" : "POST";
      const url = editingLesson
        ? `/api/lessons/${editingLesson.id}`
        : "/api/lessons";

      const unitLessons = lessons.filter((l) => l.unitId === formData.unitId);
      const maxOrder =
        unitLessons.length > 0
          ? Math.max(...unitLessons.map((l) => l.order))
          : -1;

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          unitId: formData.unitId,
          order: editingLesson ? editingLesson.order : maxOrder + 1,
        }),
      });

      if (!response.ok) throw new Error();

      showToast.success(editingLesson ? "تم تحديث الدرس" : "تم إضافة الدرس");
      closeForm();
      fetchLessons();
    } catch (error) {
      showToast.error("حدث خطأ");
    }
  };

  const handleEdit = (lesson: Lesson) => {
    setEditingLesson(lesson);
    const gradeId = lesson.unit?.gradeId || "";
    setFormData({
      name: lesson.name,
      gradeId,
      unitId: lesson.unitId,
    });
    setShowModal(true);
  };

  const getFilteredLessons = () => {
    let filtered = lessons;
    if (selectedUnitFilter) {
      filtered = filtered.filter((l) => l.unitId === selectedUnitFilter);
      return filtered.sort((a, b) => a.order - b.order);
    } else if (selectedGradeFilter) {
      const gradeUnitIds = units
        .filter((u) => u.gradeId === selectedGradeFilter)
        .map((u) => u.id);
      filtered = filtered.filter((l) => gradeUnitIds.includes(l.unitId));
    }
    return filtered.sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA;
    });
  };

  const groupedLessons = units
    .filter((unit) => !selectedGradeFilter || unit.gradeId === selectedGradeFilter)
    .map((unit) => ({
      unit,
      lessons: lessons
        .filter((l) => l.unitId === unit.id)
        .sort((a, b) => a.order - b.order),
    }));

  const filteredUnits = formData.gradeId
    ? units.filter((u) => u.gradeId === formData.gradeId)
    : [];

  const filteredUnitsForFilter = selectedGradeFilter
    ? units.filter((u) => u.gradeId === selectedGradeFilter)
    : [];

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex justify-between items-center mb-6">
          <div className="space-y-2">
            <div className="h-8 bg-gray-200 rounded-xl w-32"></div>
            <div className="h-4 bg-gray-200 rounded-xl w-48"></div>
          </div>
          <div className="h-12 bg-gray-200 rounded-xl w-36"></div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-10 bg-gray-200 rounded-lg"></div>
          <div className="h-10 bg-gray-200 rounded-lg"></div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex justify-between items-center py-4 border-b border-gray-100 last:border-0">
              <div className="space-y-2 flex-1">
                <div className="h-5 bg-gray-200 rounded-lg w-1/3"></div>
                <div className="h-4 bg-gray-200 rounded-lg w-1/4"></div>
              </div>
              <div className="flex gap-2">
                <div className="h-8 bg-gray-200 rounded-lg w-10"></div>
                <div className="h-8 bg-gray-200 rounded-lg w-10"></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="الدروس"
        description="إدارة الدروس لكل الوحدات"
        action={
          <button
            onClick={openCreateForm}
            className="px-6 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold hover:shadow-lg transition-all flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span>إضافة درس جديد</span>
          </button>
        }
      />

      {/* Filter */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5">
              تصفية حسب المرحلة الدراسية
            </label>
            <select
              value={selectedGradeFilter}
              onChange={(e) => {
                setSelectedGradeFilter(e.target.value);
                setSelectedUnitFilter("");
              }}
              className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all text-sm font-semibold text-gray-700"
            >
              <option value="">جميع المراحل</option>
              {grades.map((grade) => (
                <option key={grade.id} value={grade.id}>
                  {grade.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5">
              تصفية حسب الوحدة
            </label>
            <select
              value={selectedUnitFilter}
              onChange={(e) => setSelectedUnitFilter(e.target.value)}
              className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all text-sm font-semibold text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={!selectedGradeFilter}
            >
              <option value="">جميع الوحدات</option>
              {filteredUnitsForFilter.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Lessons List */}
      {selectedUnitFilter ? (
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-gray-100">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={(event) => handleDragEnd(event, selectedUnitFilter)}
          >
            <SortableContext
              items={getFilteredLessons().map((l) => l.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-3">
                {getFilteredLessons().map((lesson) => (
                  <SortableLessonItem
                    key={lesson.id}
                    lesson={lesson}
                    onEdit={handleEdit}
                    onDelete={(id) => setDeleteConfirm({ show: true, id })}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
          {getFilteredLessons().length === 0 && (
            <p className="text-center text-gray-500 py-8 font-medium">لا توجد دروس مطابقة</p>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {selectedGradeFilter && (
            <p className="text-xs font-semibold text-gray-500 px-1">
              اختر وحدة محددة لتفعيل إعادة ترتيب الدروس بالسحب والإفلات.
            </p>
          )}
          {groupedLessons.filter(({ lessons }) => lessons.length > 0).length ===
            0 && (
            <div className="rounded-2xl bg-white p-8 shadow-sm border border-gray-100 text-center text-gray-500 font-medium">
              لا توجد دروس مطابقة
            </div>
          )}
          {groupedLessons
            .filter(({ lessons }) => lessons.length > 0)
            .map(({ unit, lessons: unitLessons }) => (
              <div key={unit.id} className="rounded-2xl bg-white p-6 shadow-sm border border-gray-100">
                <h2 className="mb-4 text-lg font-bold text-gray-900">
                  {unit.grade?.name} - {unit.name} ({unitLessons.length} درس)
                </h2>
                <div className="space-y-3">
                  {unitLessons.map((lesson) => (
                    <div
                      key={lesson.id}
                      className="flex items-center justify-between rounded-2xl border border-gray-100 p-4 hover:bg-gray-50/40 transition-colors"
                    >
                      <div className="flex-1">
                        <h3 className="font-bold text-gray-900">
                          {lesson.name}
                        </h3>
                        <p className="text-sm text-gray-500 mt-0.5 font-semibold">
                          {lesson._count?.answers || 0} إجابة
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => handleEdit(lesson)}
                          className="text-[#1B9AAA] hover:text-[#06D6A0] transition-colors p-1"
                          title="تعديل"
                        >
                          <Pencil className="h-5 w-5" />
                        </button>
                        <button
                          onClick={() =>
                            setDeleteConfirm({ show: true, id: lesson.id })
                          }
                          className="text-[#EF476F] hover:text-red-600 transition-colors p-1"
                          title="حذف"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={closeForm}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">
                {editingLesson ? "تعديل الدرس" : "إضافة درس جديد"}
              </h2>
              <button
                onClick={closeForm}
                className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1.5">
                  اسم الدرس *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1.5">
                  المرحلة الدراسية *
                </label>
                <select
                  value={formData.gradeId}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      gradeId: e.target.value,
                      unitId: "",
                    })
                  }
                  className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all text-sm font-semibold text-gray-700"
                  required
                >
                  <option value="">اختر المرحلة</option>
                  {grades.map((grade) => (
                    <option key={grade.id} value={grade.id}>
                      {grade.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1.5">
                  الوحدة *
                </label>
                <select
                  value={formData.unitId}
                  onChange={(e) =>
                    setFormData({ ...formData, unitId: e.target.value })
                  }
                  className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] focus:border-transparent outline-none transition-all text-sm font-semibold text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  required
                  disabled={!formData.gradeId}
                >
                  <option value="">اختر الوحدة</option>
                  {filteredUnits.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-3 pt-4 border-t border-gray-100 mt-6">
                <button
                  type="button"
                  onClick={closeForm}
                  className="flex-1 rounded-xl border-2 border-gray-200 px-4 py-3 font-bold text-gray-700 hover:bg-gray-50 transition-all"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] px-4 py-3 font-bold text-white hover:shadow-lg transition-all"
                >
                  {editingLesson ? "تحديث" : "إضافة"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteConfirm.show && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setDeleteConfirm({ show: false, id: null })}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-16 h-16 rounded-full bg-[#EF476F]/10 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-[#EF476F]" />
            </div>
            <h3 className="text-xl font-bold text-center mb-2 text-gray-900">
              تأكيد الحذف
            </h3>
            <p className="text-gray-600 text-center mb-6">
              هل أنت متأكد من حذف هذا الدرس؟ سيتم حذف جميع الإجابات المرتبطة
              به.
            </p>
            <div className="flex gap-4">
              <button
                onClick={() => setDeleteConfirm({ show: false, id: null })}
                className="flex-1 px-6 py-3 border-2 border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-50 transition-all"
              >
                إلغاء
              </button>
              <button
                onClick={() =>
                  deleteConfirm.id && handleDelete(deleteConfirm.id)
                }
                className="flex-1 px-6 py-3 bg-[#EF476F] text-white rounded-xl font-bold hover:bg-red-650 transition-all"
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
