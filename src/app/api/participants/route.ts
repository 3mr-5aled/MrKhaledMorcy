import { apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { normalizeEgyptianPhone } from "@/lib/phoneUtils";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";
import type { Prisma } from "@prisma/client";

export const GET = withAdminGuard(
  async (request) => {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const gradeId = searchParams.get("gradeId") || "";

    const where: Prisma.QuizParticipantWhereInput = {};
    if (gradeId) {
      where.gradeId = gradeId;
    }

    if (search) {
      const normalized = normalizeEgyptianPhone(search);
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { phone: { contains: normalized || search } },
      ];
    }

    const participants = await db.quizParticipant.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      include: {
        grade: { select: { id: true, name: true } },
        attempts: {
          orderBy: { submittedAt: "desc" },
          select: {
            id: true,
            quizId: true,
            percentage: true,
            totalScore: true,
            maxScore: true,
            gradingStatus: true,
            submittedAt: true,
          },
        },
      },
    });

    const items = participants.map((p) => {
      const pendingReviewCount = p.attempts.filter(
        (att) => att.gradingStatus === "PENDING_REVIEW",
      ).length;

      // Best score per unique quiz (prefer graded attempts when computing averages/trend)
      const gradedAttempts = p.attempts.filter(
        (att) => att.gradingStatus !== "PENDING_REVIEW",
      );
      const sourceForAvg =
        gradedAttempts.length > 0 ? gradedAttempts : p.attempts;

      const bestByQuiz = new Map<
        string,
        { percentage: number; submittedAt: Date }
      >();
      for (const att of sourceForAvg) {
        const existing = bestByQuiz.get(att.quizId);
        if (!existing || att.percentage > existing.percentage) {
          bestByQuiz.set(att.quizId, {
            percentage: att.percentage,
            submittedAt: att.submittedAt,
          });
        }
      }

      const uniqueQuizIds = new Set(p.attempts.map((a) => a.quizId));
      const uniqueQuizEntries = Array.from(bestByQuiz.values()).sort(
        (a, b) => b.submittedAt.getTime() - a.submittedAt.getTime(),
      );

      const quizzesTaken = uniqueQuizIds.size;
      const averagePercentage =
        uniqueQuizEntries.length > 0
          ? Math.round(
              (uniqueQuizEntries.reduce((s, q) => s + q.percentage, 0) /
                uniqueQuizEntries.length) *
                10,
            ) / 10
          : 0;

      const latest = p.attempts[0] ?? null;
      let trend: "UP" | "DOWN" | "STABLE" = "STABLE";
      if (uniqueQuizEntries.length >= 2) {
        const diff =
          uniqueQuizEntries[0].percentage - uniqueQuizEntries[1].percentage;
        if (diff >= 5) trend = "UP";
        else if (diff <= -5) trend = "DOWN";
      }

      return {
        id: p.id,
        name: p.name,
        phone: p.phone,
        parentPhone: p.parentPhone,
        grade: p.grade,
        quizzesTaken,
        totalAttempts: p.attempts.length,
        pendingReviewCount,
        averagePercentage,
        latestPercentage: latest ? latest.percentage : null,
        latestSubmittedAt: latest ? latest.submittedAt.toISOString() : null,
        trend,
      };
    });

    return apiSuccess(items, 200, PRIVATE_NO_STORE_HEADERS);
  },
  { errorMessage: "حدث خطأ أثناء جلب بيانات الطلاب" },
);
