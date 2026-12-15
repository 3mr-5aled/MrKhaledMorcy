import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import { db } from "@/lib/db";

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

    return apiSuccess(participant);
  },
  { errorMessage: "حدث خطأ أثناء جلب ملف الطالب" },
);
