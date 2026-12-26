import { logActivity } from "@/lib/activity";
import {
  apiError,
  apiSuccess,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
  withAdminGuard,
} from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { invalidateQuizPublicCache } from "@/lib/publicQuizCache";
import { NextResponse } from "next/server";
import { z } from "zod";

const gradeSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  slug: z.string().max(120).optional(),
  stage: z.string().min(1).max(120).optional(),
  color: z.string().max(32).optional(),
  order: z.number().int().min(0).optional(),
});

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// GET single grade
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const grade = await db.grade.findUnique({
      where: { id },
      include: {
        units: {
          orderBy: { order: "asc" },
        },
      },
    });

    if (!grade) {
      return NextResponse.json(
        { error: "المرحلة الدراسية غير موجودة" },
        { status: 404 },
      );
    }

    return NextResponse.json(grade);
  } catch (error) {
    console.error("Error fetching grade:", error);
    return NextResponse.json(
      { error: "حدث خطأ أثناء جلب المرحلة الدراسية" },
      { status: 500 },
    );
  }
}

// PUT update grade
export const PUT = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (request, { params }, session) => {
    const { id } = await params;

    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.adminPayload,
    );
    if (!bodyResult.ok) return bodyResult.response;
    const validatedData = gradeSchema.parse(bodyResult.data);

    // Generate slug if name is being updated and slug is not provided
    const updateData: {
      name?: string;
      slug?: string;
      stage?: string;
      color?: string;
      order?: number;
    } = { ...validatedData };
    if (validatedData.name && !validatedData.slug) {
      updateData.slug = generateSlug(validatedData.name);
    }

    const grade = await db.grade.update({
      where: { id },
      data: updateData,
    });

    // Log activity (only if not just updating order)
    if (validatedData.name || validatedData.stage || validatedData.color) {
      await logActivity({
        action: "UPDATE",
        entityType: "grade",
        entityId: grade.id,
        entityName: grade.name,
        userId: session.user.id,
      });
    }

    return apiSuccess(grade);
  },
  { errorMessage: "حدث خطأ أثناء تحديث المرحلة الدراسية" },
);

// DELETE grade
export const DELETE = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }, session) => {
    const { id } = await params;

    // Get grade info before deleting
    const grade = await db.grade.findUnique({
      where: { id },
      select: { name: true },
    });

    if (!grade) {
      return apiError("المرحلة الدراسية غير موجودة", 404);
    }

    await db.grade.delete({
      where: { id },
    });
    invalidateQuizPublicCache();

    // Log activity
    await logActivity({
      action: "DELETE",
      entityType: "grade",
      entityId: id,
      entityName: grade.name,
      userId: session.user.id,
    });

    return apiSuccess({ success: true });
  },
  { errorMessage: "حدث خطأ أثناء حذف المرحلة الدراسية" },
);
