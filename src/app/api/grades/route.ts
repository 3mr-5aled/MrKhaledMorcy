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

const gradeSchema = z.object({
  name: z.string().min(1, "اسم المرحلة مطلوب").max(120),
  slug: z.string().max(120).optional(),
  stage: z.string().min(1, "المستوى الدراسي مطلوب").max(120),
  color: z.string().max(32).optional(),
  order: z.number().int().min(0).default(0),
});

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// GET all grades
export async function GET() {
  try {
    const grades = await db.grade.findMany({
      orderBy: { order: "asc" },
      include: {
        _count: {
          select: { units: true, answers: true, quizzes: true },
        },
      },
    });

    return apiSuccess(grades);
  } catch (error) {
    console.error("Error fetching grades:", error);
    return apiError("حدث خطأ أثناء جلب المراحل الدراسية");
  }
}

// POST create new grade
export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.adminPayload,
    );
    if (!bodyResult.ok) return bodyResult.response;
    const validatedData = gradeSchema.parse(bodyResult.data);

    // Generate slug if not provided
    const slug = validatedData.slug || generateSlug(validatedData.name);

    const grade = await db.grade.create({
      data: {
        ...validatedData,
        slug,
      },
    });

    // Log activity
    await logActivity({
      action: "CREATE",
      entityType: "grade",
      entityId: grade.id,
      entityName: grade.name,
      userId: session.user.id,
    });

    return apiSuccess(grade, 201);
  },
  { errorMessage: "حدث خطأ أثناء إنشاء المرحلة الدراسية" },
);
