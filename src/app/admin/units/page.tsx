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
import type { Grade, Unit } from "@/types/entities";
import { Pencil, Trash2, Plus, GripVertical, AlertTriangle, X } from "lucide-react";

function SortableUnitItem({
  unit,
  onEdit,
  onDelete,
}: {
  unit: Unit;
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
          <h3 className="font-bold text-gray-900">{unit.name}</h3>
          <p className="text-sm text-gray-500 mt-0.5">
            {unit.grade?.name} • {unit._count?.lessons || 0} درس
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={() => onEdit(unit)}
          className="text-[#1B9AAA] hover:text-[#06D6A0] transition-colors p-1"
          title="تعديل"
        >
          <Pencil className="h-5 w-5" />
        </button>
        <button
          onClick={() => onDelete(unit.id)}
          className="text-[#EF476F] hover:text-red-600 transition-colors p-1"
          title="حذف"
        >
          <Trash2 className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}

export default function AdminUnitsPage() {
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

  const [grades, setGrades] = useState<Grade[]>([]);
  const [selectedGradeFilter, setSelectedGradeFilter] = useState<string>("");

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  useEffect(() => {
    fetch("/api/grades")
      .then((res) => res.json())
      .then(setGrades)
      .catch(() => showToast.error("حدث خطأ أثناء جلب المراحل الدراسية"));
  }, []);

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

    // Optimistically update UI for this grade only
    setUnits((prev) => {
      const otherUnits = prev.filter((u) => u.gradeId !== gradeId);
      return [...otherUnits, ...newOrder];
    });

    // Update server for this grade's units only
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
      fetchUnits(); // Revert on error
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.gradeId) {
      showToast.error("يرجى ملء جميع الحقول");
      return;
    }

    try {
      const method = editingUnit ? "PUT" : "POST";
      const url = editingUnit ? `/api/units/${editingUnit.id}` : "/api/units";

      const gradeUnits = units.filter((u) => u.gradeId === formData.gradeId);
      const maxOrder =
        gradeUnits.length > 0
          ? Math.max(...gradeUnits.map((u) => u.order))
          : -1;

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          order: editingUnit ? editingUnit.order : maxOrder + 1,
        }),
      });

      if (!response.ok) throw new Error();

      showToast.success(editingUnit ? "تم تحديث الوحدة" : "تم إضافة الوحدة");
      closeForm();
      fetchUnits();
    } catch (error) {
      showToast.error("حدث خطأ");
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

  const getFilteredUnits = () => {
    let filtered = units;
    if (selectedGradeFilter) {
      filtered = filtered.filter((u) => u.gradeId === selectedGradeFilter);
    }
    return filtered.sort((a, b) => a.order - b.order);
  };

  const groupedUnits = grades.map((grade) => ({
    grade,
    units: units
      .filter((u) => u.gradeId === grade.id)
      .sort((a, b) => a.order - b.order),
  }));

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-lg">جاري التحميل...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="الوحدات"
        description="إدارة الوحدات الدراسية لكل المراحل"
        action={
          <button
            onClick={openCreateForm}
            className="px-6 py-3 bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white rounded-xl font-bold hover:shadow-lg transition-all flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span>إضافة وحدة جديدة</span>
          </button>
        }
      />

      {/* Filter */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100">
        <label className="block text-sm font-bold text-gray-700 mb-1.5">
          تصفية حسب المرحلة الدراسية
        </label>
        <select
          value={selectedGradeFilter}
          onChange={(e) => setSelectedGradeFilter(e.target.value)}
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

      {/* Units List */}
      {selectedGradeFilter ? (
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-gray-100">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={(event) => handleDragEnd(event, selectedGradeFilter)}
          >
            <SortableContext
              items={getFilteredUnits().map((u) => u.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-3">
                {getFilteredUnits().map((unit) => (
                  <SortableUnitItem
                    key={unit.id}
                    unit={unit}
                    onEdit={handleEdit}
                    onDelete={(id) => setDeleteConfirm({ show: true, id })}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
          {getFilteredUnits().length === 0 && (
            <p className="text-center text-gray-500 py-8 font-medium">لا توجد وحدات مطابقة</p>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {groupedUnits.map(({ grade, units: gradeUnits }) => (
            <div key={grade.id} className="rounded-2xl bg-white p-6 shadow-sm border border-gray-100">
              <h2 className="mb-4 text-lg font-bold text-gray-900">
                {grade.name} ({gradeUnits.length} وحدة)
              </h2>
              {gradeUnits.length > 0 ? (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={(event) => handleDragEnd(event, grade.id)}
                >
                  <SortableContext
                    items={gradeUnits.map((u) => u.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-3">
                      {gradeUnits.map((unit) => (
                        <SortableUnitItem
                          key={unit.id}
                          unit={unit}
                          onEdit={handleEdit}
                          onDelete={(id) => setDeleteConfirm({ show: true, id })}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              ) : (
                <p className="text-center text-gray-500 py-8 font-medium">لا توجد وحدات مضافة بعد</p>
              )}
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
                {editingUnit ? "تعديل الوحدة" : "إضافة وحدة جديدة"}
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
                  اسم الوحدة *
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
                    setFormData({ ...formData, gradeId: e.target.value })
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
                  {editingUnit ? "تحديث" : "إضافة"}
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
              هل أنت متأكد من حذف هذه الوحدة؟ سيتم حذف جميع الدروس المرتبطة
              بها.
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
