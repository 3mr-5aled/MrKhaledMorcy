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

const unitSchema = z.object({
  name: z.string().min(1, "اسم الوحدة مطلوب").max(200),
  slug: z.string().max(200).optional(),
  gradeId: z.string().min(1, "المرحلة الدراسية مطلوبة").max(64),
  order: z.number().int().min(0).default(0),
});

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const gradeId = searchParams.get("gradeId");

    const units = await db.unit.findMany({
      where: gradeId ? { gradeId } : undefined,
      orderBy: { order: "asc" },
      include: {
        grade: true,
        _count: {
          select: { lessons: true, answers: true, quizzes: true },
        },
      },
    });

    return apiSuccess(units);
  } catch (error) {
    console.error("Error fetching units:", error);
    return apiError("حدث خطأ أثناء جلب الوحدات");
  }
}

export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.adminPayload,
    );
    if (!bodyResult.ok) return bodyResult.response;
    const validatedData = unitSchema.parse(bodyResult.data);

    // Generate slug if not provided (fallback to timestamp if name has only punctuation)
    const slug =
      validatedData.slug ||
      generateSlug(validatedData.name) ||
      `unit-${Date.now()}`;

    const existing = await db.unit.findUnique({
      where: {
        gradeId_slug: {
          gradeId: validatedData.gradeId,
          slug,
        },
      },
      select: { id: true },
    });
    if (existing) {
      return apiError("توجد وحدة بهذا الاسم في نفس المرحلة بالفعل", 409);
    }

    const unit = await db.unit.create({
      data: {
        ...validatedData,
        slug,
      },
      include: { grade: true },
    });

    // Log activity
    await logActivity({
      action: "CREATE",
      entityType: "unit",
      entityId: unit.id,
      entityName: unit.name,
      userId: session.user.id,
    });

    return apiSuccess(unit, 201);
  },
  { errorMessage: "حدث خطأ أثناء إنشاء الوحدة" },
);
