"use client";

import ConfirmDeleteDialog from "@/components/admin/ConfirmDeleteDialog";
import PageHeader from "@/components/admin/PageHeader";
import { CurriculumGradeOverviewCard } from "@/components/admin/curriculum/CurriculumGradeOverviewCard";
import { CurriculumStageOverview } from "@/components/admin/curriculum/CurriculumStageOverview";
import {
  GradeNavigationRail,
  MasterDetailLayout,
} from "@/components/admin/navigation";
import { SortableUnitRow } from "@/components/admin/units/SortableUnitRow";
import { UnitFormModal } from "@/components/admin/units/UnitFormModal";
import { useUnits } from "@/hooks/useUnits";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { ArrowRight, Layers, Loader2, Pin, Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function AdminUnitsPageInner() {
  const searchParams = useSearchParams();
  const initialGradeId = searchParams.get("gradeId") || "";

  const {
    units,
    grades,
    stageGroups,
    pinnedIds,
    pinnedGrades,
    isPinned,
    togglePin,
    loading,
    showModal,
    editingUnit,
    deleteConfirm,
    setDeleteConfirm,
    formData,
    setFormData,
    selectedGradeId,
    setSelectedGradeId,
    selectedGrade,
    selectedGradeUnits,
    quickUnitName,
    setQuickUnitName,
    isQuickAdding,
    isDeleting,
    collapsedOverviewStages,
    toggleOverviewStage,
    getUnitCountForGrade,
    handleDragEnd,
    handleQuickAddUnit,
    handleSubmit,
    handleEdit,
    handleOpenCreateModal,
    confirmDelete,
    unitToDelete,
    closeForm,
  } = useUnits(initialGradeId);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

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

      <MasterDetailLayout
        activeScopeLabel={selectedGrade?.name || "جميع المراحل"}
        rail={
          <GradeNavigationRail
            grades={grades}
            selectedGradeId={selectedGradeId}
            onSelectGrade={setSelectedGradeId}
            getCount={getUnitCountForGrade}
            totalCount={units.length}
            pinnedIds={pinnedIds}
            onTogglePin={togglePin}
          />
        }
      >
        <div className="space-y-5">
          {selectedGrade ? (
            <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-5">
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
            <CurriculumStageOverview
              pinnedGrades={pinnedGrades}
              stageGroups={stageGroups}
              collapsedStages={collapsedOverviewStages}
              onToggleStage={toggleOverviewStage}
              getStageBadgeLabel={(stageGrades) => {
                const count = stageGrades.reduce(
                  (sum, g) => sum + getUnitCountForGrade(g.id),
                  0,
                );
                return `${count} وحدة`;
              }}
              renderGradeCard={(grade) => {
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
                return (
                  <CurriculumGradeOverviewCard
                    key={grade.id}
                    grade={grade}
                    count={gradeUnits.length}
                    countTitle={`${gradeUnits.length} وحدة`}
                    subtitle={`${gradeUnits.length} وحدة • ${totalLessons} درس • ${totalAnswers} إجابة`}
                    footerText={
                      gradeUnits.length > 0
                        ? gradeUnits.map((u) => u.name).join(" • ")
                        : "اضغط لإضافة أول وحدة لهذا الصف"
                    }
                    pinned={isPinned(grade.id)}
                    onSelect={() => setSelectedGradeId(grade.id)}
                    onTogglePin={() => togglePin(grade.id)}
                  />
                );
              }}
            />
          )}
        </div>
      </MasterDetailLayout>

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
