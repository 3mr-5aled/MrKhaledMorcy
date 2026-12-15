import { logActivity } from "@/lib/activity";
import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { regradeQuizAttempts } from "@/lib/quizGrading";

export const POST = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }, session) => {
    const { id } = await params;

    const quiz = await db.quiz.findUnique({
      where: { id },
      select: { id: true, title: true },
    });

    if (!quiz) {
      return apiError("الاختبار غير موجود", 404);
    }

    const result = await regradeQuizAttempts(id);

    await logActivity({
      action: "UPDATE",
      entityType: "quiz",
      entityId: quiz.id,
      entityName: quiz.title,
      userId: session.user.id,
      metadata: { action: "regrade", attemptsUpdated: result.attemptsUpdated },
    });

    return apiSuccess({ success: true, ...result });
  },
  { errorMessage: "حدث خطأ أثناء إعادة التصحيح" },
);
