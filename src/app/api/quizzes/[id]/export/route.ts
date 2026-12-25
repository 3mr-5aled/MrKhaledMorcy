import { apiError, withAdminGuard } from "@/lib/apiResponse";
import { formatEgyptDate } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";
import { computeQuizAnalytics } from "@/lib/quizEvaluation";
import { stripRichTextToPlainText } from "@/lib/quizRichText";
import { sanitizeSpreadsheetCell } from "@/lib/spreadsheet";
import { NextResponse } from "next/server";
import * as XLSX from "xlsx";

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
      "اسم الطالب": sanitizeSpreadsheetCell(a.participant.name),
      "رقم التليفون": sanitizeSpreadsheetCell(a.participant.phone),
      "رقم ولي الأمر": sanitizeSpreadsheetCell(a.participant.parentPhone || "—"),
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
      "السؤال": sanitizeSpreadsheetCell(
        stripRichTextToPlainText(stat.prompt, { singleLine: true }),
      ),
      "النوع": stat.type,
      "الدرجة": stat.points,
      "عدد الإجابات": stat.totalResponses,
      "الإجابات الصحيحة": stat.correctCount,
      "نسبة النجاح %": stat.accuracyRate,
    }));

    const wb = XLSX.utils.book_new();
    const wsAttempts = XLSX.utils.json_to_sheet(
      attemptRows.length > 0 ? attemptRows : [{ ملاحظة: "لا توجد محاولات بعد" }],
    );
    const wsQuestions = XLSX.utils.json_to_sheet(
      questionRows.length > 0 ? questionRows : [{ ملاحظة: "لا توجد أسئلة" }],
    );

    XLSX.utils.book_append_sheet(wb, wsAttempts, "نتائج الطلاب");
    XLSX.utils.book_append_sheet(wb, wsQuestions, "تحليل الأسئلة");

    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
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
