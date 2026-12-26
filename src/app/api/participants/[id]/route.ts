import { logActivity } from "@/lib/activity";
import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";

export const GET = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }) => {
    const { id } = await params;

    const participant = await db.quizParticipant.findUnique({
      where: { id },
      include: {
        grade: { select: { id: true, name: true } },
        attempts: {
          orderBy: { submittedAt: "desc" },
          include: {
            quiz: {
              select: {
                id: true,
                title: true,
                categoryType: true,
                totalPoints: true,
              },
            },
          },
        },
      },
    });

    if (!participant) {
      return apiError("الطالب غير موجود", 404);
    }

    return apiSuccess(participant, 200, PRIVATE_NO_STORE_HEADERS);
  },
  { errorMessage: "حدث خطأ أثناء جلب ملف الطالب" },
);

export const DELETE = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }, session) => {
    const { id } = await params;

    const participant = await db.quizParticipant.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        phone: true,
        _count: { select: { attempts: true } },
      },
    });

    if (!participant) {
      return apiError("الطالب غير موجود", 404);
    }

    // QuizAttempt and AttemptAnswer cascade-delete automatically via schema relations
    await db.quizParticipant.delete({ where: { id } });

    await logActivity({
      action: "DELETE",
      entityType: "quiz_participant",
      entityId: id,
      entityName: `${participant.name} (${participant.phone})`,
      userId: session.user.id,
      metadata: { deletedAttemptsCount: participant._count.attempts },
    });

    return apiSuccess({
      success: true,
      deletedAttemptsCount: participant._count.attempts,
    });
  },
  { errorMessage: "حدث خطأ أثناء حذف ملف الطالب" },
);
