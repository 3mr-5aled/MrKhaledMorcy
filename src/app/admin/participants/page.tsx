"use client";

import PageHeader from "@/components/admin/PageHeader";
import ParticipantDetailModal from "@/components/admin/participants/ParticipantDetailModal";
import { useParticipants } from "@/hooks/useParticipants";
import { formatEgyptDate } from "@/lib/dateUtils";
import {
  Loader2,
  Minus,
  TrendingDown,
  TrendingUp,
  UserCheck,
} from "lucide-react";

export default function AdminParticipantsPage() {
  const {
    participants,
    grades,
    isLoading,
    search,
    setSearch,
    gradeId,
    setGradeId,
    selectedParticipantId,
    setSelectedParticipantId,
  } = useParticipants();

  return (
    <div className="space-y-6">
      <PageHeader
        title="متابعة تطور الطلاب"
        description="سجل درجات وتطور مستوى الطلاب في الاختبارات التفاعلية عبر رقم التليفون"
      />

      {/* Filters */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث باسم الطالب أو رقم التليفون..."
          className="px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none"
        />
        <select
          value={gradeId}
          onChange={(e) => setGradeId(e.target.value)}
          className="px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none"
        >
          <option value="">كل المراحل الدراسية</option>
          {grades.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>

      {/* List */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {isLoading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-[#1B9AAA]" />
          </div>
        ) : participants.length === 0 ? (
          <div className="py-16 text-center text-gray-500">
            <UserCheck className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p>لا يوجد طلاب مسجلون في الاختبارات التفاعلية بعد</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {participants.map((p) => (
              <div
                key={p.id}
                onClick={() => setSelectedParticipantId(p.id)}
                className="p-4 sm:p-5 hover:bg-gray-50 cursor-pointer flex flex-wrap items-center justify-between gap-4 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-gray-900">{p.name}</span>
                    {p.grade && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#1B9AAA]/10 text-[#1B9AAA]">
                        {p.grade.name}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-gray-500 flex flex-wrap gap-3">
                    <span dir="ltr">{p.phone}</span>
                    <span>• {p.quizzesTaken} اختبار</span>
                    <span>• {p.totalAttempts} محاولة</span>
                    {p.latestSubmittedAt && (
                      <span>
                        • آخر حل: {formatEgyptDate(p.latestSubmittedAt)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-left">
                    <div className="text-lg font-bold text-[#1B9AAA]">
                      {p.averagePercentage}%
                    </div>
                    <div className="text-xs text-gray-500">المتوسط</div>
                  </div>

                  {p.trend === "UP" ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#06D6A0]/15 text-emerald-800">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>تحسن</span>
                    </span>
                  ) : p.trend === "DOWN" ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#EF476F]/15 text-[#EF476F]">
                      <TrendingDown className="w-3.5 h-3.5" />
                      <span>تراجع</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-gray-100 text-gray-600">
                      <Minus className="w-3.5 h-3.5" />
                      <span>ثابت</span>
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedParticipantId && (
        <ParticipantDetailModal
          participantId={selectedParticipantId}
          onClose={() => setSelectedParticipantId(null)}
        />
      )}
    </div>
  );
}
