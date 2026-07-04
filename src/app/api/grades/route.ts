import { logActivity } from "@/lib/activity";
import { db } from "@/lib/db";
import { apiError, apiSuccess, apiValidationError, getAuthSession, unauthorizedResponse } from "@/lib/apiResponse";
import { z } from "zod";

const gradeSchema = z.object({
  name: z.string().min(1, "اسم المرحلة مطلوب"),
  slug: z.string().optional(),
  stage: z.string().min(1, "المستوى الدراسي مطلوب"),
  color: z.string().optional(),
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
          select: { units: true },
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
export async function POST(request: Request) {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return unauthorizedResponse();
    }

    const body = await request.json();
    const validatedData = gradeSchema.parse(body);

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
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiValidationError(error.issues);
    }

    console.error("Error creating grade:", error);
    return apiError("حدث خطأ أثناء إنشاء المرحلة الدراسية");
  }
}
