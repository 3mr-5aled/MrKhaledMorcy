import { logActivity } from "@/lib/activity";
import {
  apiError,
  apiSuccess,
  getAuthSession,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { regradeQuizAttempts } from "@/lib/quizGrading";

export async function POST(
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
  } catch (error) {
    console.error("Error regrading quiz:", error);
    return apiError("حدث خطأ أثناء إعادة التصحيح", 500);
  }
}
