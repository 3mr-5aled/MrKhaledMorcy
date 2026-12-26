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

const unitSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  slug: z.string().max(200).optional(),
  gradeId: z.string().min(1).max(64).optional(),
  order: z.number().int().min(0).optional(),
});

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const unit = await db.unit.findUnique({
      where: { id },
      include: {
        grade: true,
        lessons: {
          orderBy: { order: "asc" },
        },
      },
    });

    if (!unit) {
      return NextResponse.json({ error: "الوحدة غير موجودة" }, { status: 404 });
    }

    return NextResponse.json(unit);
  } catch (error) {
    console.error("Error fetching unit:", error);
    return NextResponse.json(
      { error: "حدث خطأ أثناء جلب الوحدة" },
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
    const validatedData = unitSchema.parse(bodyResult.data);

    // Generate slug if name is being updated and slug is not provided
    const updateData: {
      name?: string;
      slug?: string;
      gradeId?: string;
      order?: number;
    } = { ...validatedData };
    if (validatedData.name && !validatedData.slug) {
      updateData.slug = generateSlug(validatedData.name);
    }

    const unit = await db.unit.update({
      where: { id },
      data: updateData,
      include: { grade: true },
    });

    // Log activity (only if not just updating order)
    if (validatedData.name || validatedData.gradeId) {
      await logActivity({
        action: "UPDATE",
        entityType: "unit",
        entityId: unit.id,
        entityName: unit.name,
        userId: session.user.id,
      });
    }

    return apiSuccess(unit);
  },
  { errorMessage: "حدث خطأ أثناء تحديث الوحدة" },
);

export const DELETE = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }, session) => {
    const { id } = await params;

    // Get unit info before deleting
    const unit = await db.unit.findUnique({
      where: { id },
      select: { name: true },
    });

    if (!unit) {
      return apiError("الوحدة غير موجودة", 404);
    }

    await db.unit.delete({
      where: { id },
    });
    invalidateQuizPublicCache();

    // Log activity
    await logActivity({
      action: "DELETE",
      entityType: "unit",
      entityId: id,
      entityName: unit.name,
      userId: session.user.id,
    });

    return apiSuccess({ success: true });
  },
  { errorMessage: "حدث خطأ أثناء حذف الوحدة" },
);
