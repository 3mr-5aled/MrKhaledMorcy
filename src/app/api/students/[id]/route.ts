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
import { deleteMediaAsset } from "@/lib/mediaLifecycle";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";
import { isSafeMediaPathOrUrl } from "@/lib/urlSafety";
import { NextResponse } from "next/server";
import { z } from "zod";

const studentUpdateSchema = z.object({
  name: z.string().min(1).max(150).optional(),
  gradeId: z.string().min(1).max(64).optional(),
  studentGrade: z.number().int().min(0).max(10_000).optional(),
  testGrade: z.number().int().min(1).max(10_000).optional(),
  position: z.enum(["FIRST", "SECOND", "THIRD", "NONE"]).optional(),
  image: z
    .string()
    .max(1_000)
    .refine((val) => !val || isSafeMediaPathOrUrl(val), "رابط الصورة غير صالح")
    .optional()
    .nullable(),
  isVisible: z.boolean().optional(),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const isAdmin = isAdminSession(await getAuthSession());
    const student = await db.student.findUnique({
      where: { id },
      include: {
        grade: {
          select: {
            id: true,
            name: true,
            slug: true,
            stage: true,
            color: true,
          },
        },
      },
    });

    if (!student || (!isAdmin && !student.isVisible)) {
      return NextResponse.json({ error: "الطالب غير موجود" }, { status: 404 });
    }

    return NextResponse.json(
      student,
      isAdmin ? { headers: PRIVATE_NO_STORE_HEADERS } : undefined,
    );
  } catch (error) {
    console.error("Error fetching student:", error);
    return NextResponse.json(
      { error: "حدث خطأ أثناء جلب بيانات الطالب" },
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
    const validatedData = studentUpdateSchema.parse(bodyResult.data);

    const oldStudent = await db.student.findUnique({
      where: { id },
      select: { image: true },
    });
    if (!oldStudent) {
      return apiError("الطالب غير موجود", 404);
    }

    const student = await db.student.update({
      where: { id },
      data: validatedData,
      include: {
        grade: {
          select: {
            id: true,
            name: true,
            slug: true,
            stage: true,
            color: true,
          },
        },
      },
    });

    // Best-effort post-commit cleanup when student photo is replaced or cleared
    if (
      validatedData.image !== undefined &&
      oldStudent.image &&
      oldStudent.image !== validatedData.image
    ) {
      try {
        await deleteMediaAsset(oldStudent.image, {
          userId: session.user.id,
          changeReason: "Student image replaced",
        });
      } catch (cleanupError) {
        console.error("Post-update student image cleanup error:", cleanupError);
      }
    }

    // Log activity
    await logActivity({
      action: "UPDATE",
      entityType: "student",
      entityId: student.id,
      entityName: student.name,
      userId: session.user.id,
    });

    return apiSuccess(student);
  },
  { errorMessage: "حدث خطأ أثناء تحديث بيانات الطالب" },
);

export const DELETE = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }, session) => {
    const { id } = await params;

    // Get student info before deleting
    const student = await db.student.findUnique({
      where: { id },
      select: { name: true, image: true },
    });

    if (!student) {
      return apiError("الطالب غير موجود", 404);
    }

    await db.student.delete({
      where: { id },
    });

    // Best-effort post-commit cleanup of student image (and derived thumbnail)
    if (student.image) {
      try {
        await deleteMediaAsset(student.image, {
          userId: session.user.id,
          changeReason: "Student deleted",
        });
      } catch (cleanupError) {
        console.error("Post-delete student image cleanup error:", cleanupError);
      }
    }

    // Log activity
    await logActivity({
      action: "DELETE",
      entityType: "student",
      entityId: id,
      entityName: student.name,
      userId: session.user.id,
    });

    return apiSuccess({ success: true });
  },
  { errorMessage: "حدث خطأ أثناء حذف الطالب" },
);
