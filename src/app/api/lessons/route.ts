import { logActivity } from "@/lib/activity";
import { db } from "@/lib/db";
import { apiError, apiSuccess, apiValidationError, getAuthSession, unauthorizedResponse } from "@/lib/apiResponse";
import { z } from "zod";

const lessonSchema = z.object({
  name: z.string().min(1, "اسم الدرس مطلوب"),
  unitId: z.string().min(1, "الوحدة مطلوبة"),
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
          select: { answers: true },
        },
      },
    });

    return apiSuccess(lessons);
  } catch (error) {
    console.error("Error fetching lessons:", error);
    return apiError("حدث خطأ أثناء جلب الدروس");
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return unauthorizedResponse();
    }

    const body = await request.json();
    const validatedData = lessonSchema.parse(body);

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
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiValidationError(error.issues);
    }

    console.error("Error creating lesson:", error);
    return apiError("حدث خطأ أثناء إنشاء الدرس");
  }
}
