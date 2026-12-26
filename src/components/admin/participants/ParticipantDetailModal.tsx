"use client";

import { formatEgyptDate } from "@/lib/dateUtils";
import { buildResultWhatsAppUrl } from "@/lib/phoneUtils";
import showToast from "@/lib/toast";
import { Loader2, MessageCircle, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

interface ParticipantDetailModalProps {
  participantId: string;
  onClose: () => void;
}

interface ParticipantDetail {
  id: string;
  name: string;
  phone: string;
  parentPhone: string | null;
  grade: { id: string; name: string } | null;
  attempts: Array<{
    id: string;
    attemptNumber: number;
    submittedAt: string;
    totalScore: number;
    maxScore: number;
    percentage: number;
    gradingStatus: string;
    quiz: {
      id: string;
      title: string;
      categoryType: string;
    };
  }>;
}

export default function ParticipantDetailModal({
  participantId,
  onClose,
}: ParticipantDetailModalProps) {
  const [data, setData] = useState<ParticipantDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`/api/participants/${participantId}`);
        if (!res.ok) throw new Error("تعذر جلب ملف الطالب");
        setData(await res.json());
      } catch (err) {
        showToast.error(err instanceof Error ? err.message : "حدث خطأ");
        onCloseRef.current();
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [participantId]);

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {data ? data.name : "ملف الطالب"}
            </h2>
            {data && (
              <div className="text-sm text-gray-500 flex flex-wrap gap-3 mt-0.5">
                <span dir="ltr">{data.phone}</span>
                {data.grade && <span>• {data.grade.name}</span>}
                {data.parentPhone && (
                  <span dir="ltr">• ولي الأمر: {data.parentPhone}</span>
                )}
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-3 flex-1">
          {isLoading || !data ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-[#1B9AAA]" />
            </div>
          ) : data.attempts.length === 0 ? (
            <div className="py-10 text-center text-gray-500">
              لم يسجل الطالب أي محاولات بعد
            </div>
          ) : (
            data.attempts.map((att) => {
              const targetPhone = data.parentPhone || data.phone;
              const waUrl = buildResultWhatsAppUrl({
                phone: targetPhone,
                studentName: data.name,
                quizTitle: att.quiz.title,
                totalScore: att.totalScore,
                maxScore: att.maxScore,
                percentage: att.percentage,
                gradingStatus: att.gradingStatus,
                resultsUrl: origin
                  ? `${origin}/quizzes/results?phone=${data.phone}`
                  : undefined,
              });

              return (
                <div
                  key={att.id}
                  className="p-4 rounded-2xl border border-gray-200 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <Link
                      href={`/admin/quizzes/${att.quiz.id}/analytics`}
                      className="font-bold text-gray-900 hover:text-[#1B9AAA]"
                    >
                      {att.quiz.title}
                    </Link>
                    <div className="text-xs text-gray-500 mt-1">
                      محاولة #{att.attemptNumber} •{" "}
                      {formatEgyptDate(att.submittedAt)}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-left">
                      <div className="font-bold text-[#1B9AAA]">
                        {att.totalScore} / {att.maxScore}
                      </div>
                      <div className="text-xs text-gray-500">
                        {Math.round(att.percentage)}%
                      </div>
                    </div>

                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 bg-[#25D366]/10 text-[#25D366] rounded-xl hover:bg-[#25D366]/20"
                      title={
                        data.parentPhone
                          ? "إرسال لولي الأمر عبر واتساب"
                          : "إرسال للطالب عبر واتساب"
                      }
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
