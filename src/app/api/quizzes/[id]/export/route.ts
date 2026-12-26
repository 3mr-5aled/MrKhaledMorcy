import { apiError, withAdminGuard } from "@/lib/apiResponse";
import { formatEgyptDate } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import { createExcelBuffer } from "@/lib/excelExport";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";
import { computeQuizAnalytics } from "@/lib/quizEvaluation";
import { stripRichTextToPlainText } from "@/lib/quizRichText";
import { NextResponse } from "next/server";

const STATUS_LABELS: Record<string, string> = {
  AUTO_GRADED: "مصحح تلقائياً",
  PENDING_REVIEW: "في انتظار تصحيح المقالي",
  GRADED: "مكتمل التصحيح",
};

export const GET = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }) => {
    const { id } = await params;

    const quiz = await db.quiz.findUnique({
      where: { id },
      include: {
        questions: {
          orderBy: [{ section: { order: "asc" } }, { order: "asc" }],
        },
        attempts: {
          orderBy: { submittedAt: "desc" },
          include: {
            participant: true,
            answers: true,
          },
        },
      },
    });

    if (!quiz) {
      return apiError("الاختبار غير موجود", 404);
    }

    const attemptRows = quiz.attempts.map((a, index) => ({
      "#": index + 1,
      "اسم الطالب": a.participant.name,
      "رقم التليفون": a.participant.phone,
      "رقم ولي الأمر": a.participant.parentPhone || "—",
      "رقم المحاولة": a.attemptNumber,
      "درجة التلقائي": a.autoScore,
      "درجة المقالي": a.manualScore,
      "الدرجة الكلية": a.totalScore,
      "الدرجة النهائية": a.maxScore,
      "النسبة %": a.percentage,
      "حالة التصحيح": STATUS_LABELS[a.gradingStatus] || a.gradingStatus,
      "تاريخ التسليم": formatEgyptDate(a.submittedAt),
    }));

    const { questionStats } = computeQuizAnalytics(quiz.questions, quiz.attempts);
    const questionRows = questionStats.map((stat, idx) => ({
      "رقم السؤال": idx + 1,
      "السؤال": stripRichTextToPlainText(stat.prompt, { singleLine: true }),
      "النوع": stat.type,
      "الدرجة": stat.points,
      "عدد الإجابات": stat.totalResponses,
      "الإجابات الصحيحة": stat.correctCount,
      "نسبة النجاح %": stat.accuracyRate,
    }));

    const buffer = await createExcelBuffer([
      {
        name: "نتائج الطلاب",
        rightToLeft: true,
        rows:
          attemptRows.length > 0
            ? attemptRows
            : [{ ملاحظة: "لا توجد محاولات بعد" }],
      },
      {
        name: "تحليل الأسئلة",
        rightToLeft: true,
        rows:
          questionRows.length > 0
            ? questionRows
            : [{ ملاحظة: "لا توجد أسئلة" }],
      },
    ]);

    const safeFilename = encodeURIComponent(`quiz-${quiz.title}-results.xlsx`);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        ...PRIVATE_NO_STORE_HEADERS,
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename*=UTF-8''${safeFilename}`,
      },
    });
  },
  { errorMessage: "حدث خطأ أثناء تصدير النتائج" },
);
