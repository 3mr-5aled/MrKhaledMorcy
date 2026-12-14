import {
  apiError,
  apiSuccess,
  getAuthSession,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { db } from "@/lib/db";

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
  } catch (error) {
    console.error("Error fetching participant:", error);
    return apiError("حدث خطأ أثناء جلب ملف الطالب", 500);
  }
}
