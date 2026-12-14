import {
  apiError,
  getAuthSession,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { formatEgyptDate } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import { sanitizeSpreadsheetCell } from "@/lib/spreadsheet";
import { NextResponse } from "next/server";
import * as XLSX from "xlsx";

const STATUS_LABELS: Record<string, string> = {
  AUTO_GRADED: "مصحح تلقائياً",
  PENDING_REVIEW: "في انتظار تصحيح المقالي",
  GRADED: "مكتمل التصحيح",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return unauthorizedResponse();
    }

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

    const questionRows = quiz.questions.map((q, idx) => {
      const responses = quiz.attempts.flatMap((a) =>
        a.answers.filter((ans) => ans.questionId === q.id),
      );
      const totalResponses = responses.length;
      const correctCount = responses.filter(
        (r) =>
          r.isCorrect === true ||
          (r.maxPoints > 0 && r.pointsAwarded >= r.maxPoints),
      ).length;
      const accuracy =
        totalResponses > 0
          ? Math.round((correctCount / totalResponses) * 100)
          : 0;

      return {
        "رقم السؤال": idx + 1,
        "السؤال": sanitizeSpreadsheetCell(q.prompt),
        "النوع": q.type,
        "الدرجة": q.points,
        "عدد الإجابات": totalResponses,
        "الإجابات الصحيحة": correctCount,
        "نسبة النجاح %": accuracy,
      };
    });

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
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename*=UTF-8''${safeFilename}`,
      },
    });
  } catch (error) {
    console.error("Error exporting quiz results:", error);
    return apiError("حدث خطأ أثناء تصدير النتائج", 500);
  }
}
