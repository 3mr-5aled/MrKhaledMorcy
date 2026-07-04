import { logActivity } from "@/lib/activity";
import { db } from "@/lib/db";
import { apiError, apiSuccess, apiValidationError, getAuthSession, unauthorizedResponse } from "@/lib/apiResponse";
import { z } from "zod";

const unitSchema = z.object({
  name: z.string().min(1, "اسم الوحدة مطلوب"),
  slug: z.string().optional(),
  gradeId: z.string().min(1, "المرحلة الدراسية مطلوبة"),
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
          select: { lessons: true },
        },
      },
    });

    return apiSuccess(units);
  } catch (error) {
    console.error("Error fetching units:", error);
    return apiError("حدث خطأ أثناء جلب الوحدات");
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return unauthorizedResponse();
    }

    const body = await request.json();
    const validatedData = unitSchema.parse(body);

    // Generate slug if not provided
    const slug = validatedData.slug || generateSlug(validatedData.name);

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
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiValidationError(error.issues);
    }

    console.error("Error creating unit:", error);
    return apiError("حدث خطأ أثناء إنشاء الوحدة");
  }
}
