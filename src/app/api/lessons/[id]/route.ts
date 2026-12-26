import { logActivity } from "@/lib/activity";
import {
  apiError,
  apiSuccess,
  getAuthSession,
  isAdminSession,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
  withAdminGuard,
} from "@/lib/apiResponse";
import { db } from "@/lib/db";
import {
  invalidateQuizPublicCache,
  PRIVATE_NO_STORE_HEADERS,
} from "@/lib/publicQuizCache";
import { NextResponse } from "next/server";
import { z } from "zod";

const lessonSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  unitId: z.string().min(1).max(64).optional(),
  order: z.number().int().min(0).optional(),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const isAdmin = isAdminSession(await getAuthSession());
    const lesson = await db.lesson.findUnique({
      where: { id },
      include: {
        unit: {
          include: {
            grade: true,
          },
        },
        answers: {
          ...(isAdmin
            ? {}
            : { where: { status: "PUBLISHED", isVisible: true } }),
          orderBy: { order: "asc" },
        },
      },
    });

    if (!lesson) {
      return NextResponse.json({ error: "الدرس غير موجود" }, { status: 404 });
    }

    return NextResponse.json(
      lesson,
      isAdmin ? { headers: PRIVATE_NO_STORE_HEADERS } : undefined,
    );
  } catch (error) {
    console.error("Error fetching lesson:", error);
    return NextResponse.json(
      { error: "حدث خطأ أثناء جلب الدرس" },
      { status: 500 },
    );
  }
}

export const PUT = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (request, { params }, session) => {
    const { id } = await params;

    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.adminPayload,
    );
    if (!bodyResult.ok) return bodyResult.response;
    const validatedData = lessonSchema.parse(bodyResult.data);

    const lesson = await db.lesson.update({
      where: { id },
      data: validatedData,
      include: {
        unit: {
          include: {
            grade: true,
          },
        },
      },
    });

    // Log activity (only if not just updating order)
    if (validatedData.name || validatedData.unitId) {
      await logActivity({
        action: "UPDATE",
        entityType: "lesson",
        entityId: lesson.id,
        entityName: lesson.name,
        userId: session.user.id,
      });
    }

    return apiSuccess(lesson);
  },
  { errorMessage: "حدث خطأ أثناء تحديث الدرس" },
);

export const DELETE = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }, session) => {
    const { id } = await params;

    // Get lesson info before deleting
    const lesson = await db.lesson.findUnique({
      where: { id },
      select: { name: true },
    });

    if (!lesson) {
      return apiError("الدرس غير موجود", 404);
    }

    await db.lesson.delete({
      where: { id },
    });
    invalidateQuizPublicCache();

    // Log activity
    await logActivity({
      action: "DELETE",
      entityType: "lesson",
      entityId: id,
      entityName: lesson.name,
      userId: session.user.id,
    });

    return apiSuccess({ success: true });
  },
  { errorMessage: "حدث خطأ أثناء حذف الدرس" },
);
