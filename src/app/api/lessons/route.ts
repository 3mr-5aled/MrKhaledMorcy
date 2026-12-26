import { logActivity } from "@/lib/activity";
import { db } from "@/lib/db";
import {
  apiError,
  apiSuccess,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
  withAdminGuard,
} from "@/lib/apiResponse";
import { z } from "zod";

const lessonSchema = z.object({
  name: z.string().min(1, "اسم الدرس مطلوب").max(200),
  unitId: z.string().min(1, "الوحدة مطلوبة").max(64),
  order: z.number().int().min(0).default(0),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const unitId = searchParams.get("unitId");

    const lessons = await db.lesson.findMany({
      where: unitId ? { unitId } : undefined,
      orderBy: { order: "asc" },
      include: {
        unit: {
          include: {
            grade: true,
          },
        },
        _count: {
          select: { answers: true, quizzes: true },
        },
      },
    });

    return apiSuccess(lessons);
  } catch (error) {
    console.error("Error fetching lessons:", error);
    return apiError("حدث خطأ أثناء جلب الدروس");
  }
}

export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.adminPayload,
    );
    if (!bodyResult.ok) return bodyResult.response;
    const validatedData = lessonSchema.parse(bodyResult.data);

    const lesson = await db.lesson.create({
      data: validatedData,
      include: {
        unit: {
          include: {
            grade: true,
          },
        },
      },
    });

    // Log activity
    await logActivity({
      action: "CREATE",
      entityType: "lesson",
      entityId: lesson.id,
      entityName: lesson.name,
      userId: session.user.id,
    });

    return apiSuccess(lesson, 201);
  },
  { errorMessage: "حدث خطأ أثناء إنشاء الدرس" },
);
