"use client";

import {
  getStudentScorePercent,
  type Student,
} from "@/hooks/useStudents";
import {
  Award,
  Crown,
  Eye,
  EyeOff,
  Medal,
  Pencil,
  Trash2,
} from "lucide-react";
import Image from "next/image";

function PositionBadge({ position }: { position: Student["position"] }) {
  if (position === "FIRST") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFC43D]/25 text-amber-950 border border-[#FFC43D]/60 text-[11px] font-extrabold">
        <Crown className="w-3.5 h-3.5 text-amber-600" />
        الأول
      </span>
    );
  }
  if (position === "SECOND") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#1B9AAA]/15 text-[#1B9AAA] border border-[#1B9AAA]/30 text-[11px] font-extrabold">
        <Medal className="w-3.5 h-3.5" />
        الثاني
      </span>
    );
  }
  if (position === "THIRD") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EF476F]/12 text-[#EF476F] border border-[#EF476F]/30 text-[11px] font-extrabold">
        <Award className="w-3.5 h-3.5" />
        الثالث
      </span>
    );
  }
  return null;
}

function StudentAvatar({ student }: { student: Student }) {
  const ringClass =
    student.position === "FIRST"
      ? "ring-2 ring-[#FFC43D]"
      : student.position === "SECOND"
        ? "ring-2 ring-[#1B9AAA]"
        : student.position === "THIRD"
          ? "ring-2 ring-[#EF476F]"
          : "ring-2 ring-gray-200/80";

  if (student.image) {
    return (
      <div
        className={`relative w-12 h-12 rounded-full overflow-hidden flex-shrink-0 bg-gray-100 ${ringClass}`}
      >
        <Image
          src={student.image}
          alt={student.name}
          fill
          sizes="48px"
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`w-12 h-12 rounded-full bg-gradient-to-br from-[#1B9AAA] to-[#06D6A0] text-white font-extrabold text-lg flex items-center justify-center flex-shrink-0 ${ringClass}`}
    >
      {student.name.trim().charAt(0) || "ط"}
    </div>
  );
}

interface StudentRowCardProps {
  student: Student;
  checked: boolean;
  isToggling: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onToggleVisibility: () => void;
  onDelete: () => void;
}

export function StudentRowCard({
  student,
  checked,
  isToggling,
  onSelect,
  onEdit,
  onToggleVisibility,
  onDelete,
}: StudentRowCardProps) {
  const percent = getStudentScorePercent(student);

  return (
    <div
      onClick={onEdit}
      className={`group flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all cursor-pointer ${
        checked
          ? "bg-[#1B9AAA]/[0.05] border-[#1B9AAA]/50"
          : "bg-gray-50/70 hover:bg-white border-gray-200/80 hover:border-[#1B9AAA]/40 hover:shadow-xs"
      } ${!student.isVisible ? "opacity-75" : ""}`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div onClick={(e) => e.stopPropagation()}>
          <input
            type="checkbox"
            checked={checked}
            onChange={onSelect}
            aria-label={`تحديد ${student.name}`}
            className="w-4 h-4 rounded accent-[#1B9AAA] cursor-pointer"
          />
        </div>

        <StudentAvatar student={student} />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-extrabold text-sm text-[#1A1A1A] group-hover:text-[#1B9AAA] transition-colors truncate">
              {student.name}
            </h3>
            <PositionBadge position={student.position} />
            {!student.isVisible && (
              <span className="px-2 py-0.5 rounded-full bg-gray-200 text-gray-600 text-[10px] font-extrabold">
                مخفي
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 mt-1">
            <span className="inline-flex items-center gap-1 font-bold text-gray-600">
              <span
                className="w-2 h-2 rounded-full"
                style={{
                  backgroundColor: student.grade.color || "#1B9AAA",
                }}
              />
              {student.grade.name}
            </span>
            <span>•</span>
            <span className="font-extrabold text-[#1A1A1A]">
              {student.studentGrade} / {student.testGrade}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#06D6A0]/15 text-emerald-800 text-[11px] font-extrabold">
              {percent}%
            </span>
          </div>
        </div>
      </div>

      <div
        className="flex items-center gap-1.5 flex-shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={isToggling}
          onClick={onToggleVisibility}
          className={`p-2 rounded-xl transition-colors disabled:opacity-50 ${
            student.isVisible
              ? "bg-[#06D6A0]/15 text-emerald-700 hover:bg-[#06D6A0] hover:text-white"
              : "bg-gray-200 text-gray-600 hover:bg-gray-300"
          }`}
          title={student.isVisible ? "إخفاء مؤقتاً" : "إظهار"}
          aria-label={
            student.isVisible
              ? `إخفاء ${student.name}`
              : `إظهار ${student.name}`
          }
        >
          {student.isVisible ? (
            <Eye className="w-4 h-4" />
          ) : (
            <EyeOff className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onEdit}
          className="p-2 rounded-xl bg-[#1B9AAA]/10 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white transition-colors"
          title="تعديل"
          aria-label={`تعديل ${student.name}`}
        >
          <Pencil className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onDelete}
          className="p-2 rounded-xl bg-[#EF476F]/10 text-[#EF476F] hover:bg-[#EF476F] hover:text-white transition-colors"
          title="حذف"
          aria-label={`حذف ${student.name}`}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
