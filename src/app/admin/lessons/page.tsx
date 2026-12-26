"use client";

import ConfirmDeleteDialog from "@/components/admin/ConfirmDeleteDialog";
import PageHeader from "@/components/admin/PageHeader";
import { CurriculumGradeOverviewCard } from "@/components/admin/curriculum/CurriculumGradeOverviewCard";
import { CurriculumStageOverview } from "@/components/admin/curriculum/CurriculumStageOverview";
import { LessonFormModal } from "@/components/admin/lessons/LessonFormModal";
import { LessonUnitGroupCard } from "@/components/admin/lessons/LessonUnitGroupCard";
import {
  GradeNavigationRail,
  MasterDetailLayout,
} from "@/components/admin/navigation";
import { useLessons } from "@/hooks/useLessons";
import {
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { ArrowRight, Loader2, Pin, Plus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function AdminLessonsPageInner() {
  const searchParams = useSearchParams();
  const initialGradeId = searchParams.get("gradeId") || "";
  const initialUnitId = searchParams.get("unitId") || "";

  const {
    lessons,
    units,
    grades,
    stageGroups,
    pinnedIds,
    pinnedGrades,
    isPinned,
    togglePin,
    loading,
    showModal,
    editingLesson,
    deleteConfirm,
    setDeleteConfirm,
    formData,
    setFormData,
    selectedGradeId,
    selectedGrade,
    gradeUnits,
    effectiveTargetUnitId,
    setTargetUnitId,
    quickLessonName,
    setQuickLessonName,
    isQuickAdding,
    isDeleting,
    collapsedUnits,
    allUnitsCollapsed,
    collapsedOverviewStages,
    inlineAddUnitId,
    setInlineAddUnitId,
    inlineLessonName,
    setInlineLessonName,
    getLessonCountForGrade,
    handleSelectGrade,
    toggleOverviewStage,
    toggleUnitCollapsed,
    toggleUnitAndSelect,
    toggleInlineAddForUnit,
    toggleAllUnits,
    handleDragEnd,
    handleTopQuickAdd,
    handleInlineUnitQuickAdd,
    handleSubmit,
    handleEdit,
    handleOpenCreateModal,
    confirmDelete,
    lessonToDelete,
    closeForm,
  } = useLessons(initialGradeId, initialUnitId);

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

      <MasterDetailLayout
        activeScopeLabel={selectedGrade?.name || "جميع المراحل"}
        rail={
          <GradeNavigationRail
            grades={grades}
            selectedGradeId={selectedGradeId}
            onSelectGrade={handleSelectGrade}
            getCount={getLessonCountForGrade}
            totalCount={lessons.length}
            pinnedIds={pinnedIds}
            onTogglePin={togglePin}
          />
        }
      >
        <div className="space-y-5">
          {selectedGrade ? (
            <div className="space-y-4">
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

              {gradeUnits.map((unit) => {
                const unitLessons = lessons
                  .filter((l) => l.unitId === unit.id)
                  .sort((a, b) => a.order - b.order);

                return (
                  <LessonUnitGroupCard
                    key={unit.id}
                    unit={unit}
                    unitLessons={unitLessons}
                    collapsed={Boolean(collapsedUnits[unit.id])}
                    isSelectedTarget={effectiveTargetUnitId === unit.id}
                    showInlineAdd={inlineAddUnitId === unit.id}
                    inlineLessonName={inlineLessonName}
                    isQuickAdding={isQuickAdding}
                    sensors={sensors}
                    onToggleHeader={() => toggleUnitAndSelect(unit.id)}
                    onToggleCollapse={() => toggleUnitCollapsed(unit.id)}
                    onToggleInlineAdd={() => toggleInlineAddForUnit(unit.id)}
                    onInlineNameChange={setInlineLessonName}
                    onInlineSubmit={(e) => handleInlineUnitQuickAdd(e, unit.id)}
                    onCancelInlineAdd={() => setInlineAddUnitId(null)}
                    onDragEnd={(event) => handleDragEnd(event, unit.id)}
                    onEditLesson={handleEdit}
                    onDeleteLesson={(id) =>
                      setDeleteConfirm({ show: true, id })
                    }
                  />
                );
              })}
            </div>
          ) : (
            <CurriculumStageOverview
              pinnedGrades={pinnedGrades}
              stageGroups={stageGroups}
              collapsedStages={collapsedOverviewStages}
              onToggleStage={toggleOverviewStage}
              getStageBadgeLabel={(stageGrades) => {
                const count = stageGrades.reduce(
                  (sum, g) => sum + getLessonCountForGrade(g.id),
                  0,
                );
                return `${count} درس`;
              }}
              renderGradeCard={(grade) => {
                const gUnits = units
                  .filter((u) => u.gradeId === grade.id)
                  .sort((a, b) => a.order - b.order);
                const gUnitIds = new Set(gUnits.map((u) => u.id));
                const gLessons = lessons.filter((l) => gUnitIds.has(l.unitId));
                return (
                  <CurriculumGradeOverviewCard
                    key={grade.id}
                    grade={grade}
                    count={gLessons.length}
                    countTitle={`${gLessons.length} درس`}
                    subtitle={`${gUnits.length} وحدة • ${gLessons.length} درس`}
                    footerText={
                      gUnits.length > 0
                        ? gUnits.map((u) => u.name).join(" • ")
                        : "لا توجد وحدات بعد — أضف وحدة أولاً"
                    }
                    pinned={isPinned(grade.id)}
                    onSelect={() => handleSelectGrade(grade.id)}
                    onTogglePin={() => togglePin(grade.id)}
                  />
                );
              }}
            />
          )}
        </div>
      </MasterDetailLayout>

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
