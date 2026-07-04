import { logActivity } from "@/lib/activity";
import { calculateStatus, formatEgyptDate, toUTC } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import { apiError, apiSuccess, apiValidationError, getAuthSession, unauthorizedResponse } from "@/lib/apiResponse";
import { z } from "zod";

const answerSchema = z
  .object({
    title: z.string().min(1, "العنوان مطلوب"),
    description: z.string().optional().nullable(),
    type: z.enum(["PDF", "IMAGE", "YOUTUBE", "DRIVE", "EXTERNAL_LINK"], {
      message: "نوع الإجابة غير صالح",
    }),
    url: z.string().optional().default(""),
    images: z.array(z.string()).optional().default([]),
    externalUrl: z.string().optional().nullable(),
    lessonId: z.string().min(1, "الدرس مطلوب").optional().nullable(),
    unitId: z.string().optional().nullable(),
    gradeId: z.string().optional().nullable(),
    categoryType: z.enum(["LESSON", "UNIT_EXERCISE", "EXAM", "OTHER"], {
      message: "نوع الفئة غير صالح",
    }),
    customTitle: z.string().optional().nullable(),
    order: z.number().int().min(0).default(0),
    fileSize: z.number().int().optional().nullable(),
    publishAt: z.string().datetime().optional().nullable(),
    status: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED"]).optional(),
    isVisible: z.boolean().default(true),
  })
  .refine(
    (data) => {
      // For EXTERNAL_LINK or DRIVE type, externalUrl is required
      if (data.type === "EXTERNAL_LINK" || data.type === "DRIVE") {
        return data.externalUrl && data.externalUrl.length > 0;
      }
      // For IMAGE type, either url or images array must have content
      if (data.type === "IMAGE") {
        return data.images.length > 0 || data.url.length > 0;
      }
      // For PDF and YOUTUBE, url is required
      return data.url.length > 0;
    },
    {
      message: "الرابط أو الملف مطلوب",
      path: ["url"],
    },
  );

export async function GET(request: Request) {
  try {
    const session = await getAuthSession();
    const isAdmin = !!session?.user?.id;

    const { searchParams } = new URL(request.url);
    const lessonId = searchParams.get("lessonId");
    const unitId = searchParams.get("unitId");
    const gradeId = searchParams.get("gradeId");
    const categoryType = searchParams.get("categoryType");

    const answers = await db.answer.findMany({
      where: {
        ...(lessonId && { lessonId }),
        ...(categoryType && { categoryType: categoryType as any }),
        ...(unitId && {
          OR: [{ unitId }, { lesson: { unitId } }],
        }),
        ...(gradeId && {
          OR: [
            { gradeId },
            { unit: { gradeId } },
            { lesson: { unit: { gradeId } } },
          ],
        }),
        // Only show published/visible answers to non-admin users
        ...(!isAdmin && {
          isVisible: true,
          status: "PUBLISHED",
        }),
      },
      orderBy: { order: "asc" },
      include: {
        lesson: {
          include: {
            unit: {
              include: {
                grade: true,
              },
            },
          },
        },
        unit: {
          include: {
            grade: true,
          },
        },
        grade: true,
      },
    });

    return apiSuccess(answers);
  } catch (error) {
    console.error("Error fetching answers:", error);
    return apiError("حدث خطأ أثناء جلب الإجابات");
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return unauthorizedResponse();
    }

    const body = await request.json();

    // Clean up empty string fields to null or undefined
    const cleanedBody = {
      ...body,
      lessonId: body.lessonId === "" ? null : body.lessonId,
      unitId: body.unitId === "" ? null : body.unitId,
      gradeId: body.gradeId === "" ? null : body.gradeId,
      externalUrl: body.externalUrl === "" ? null : body.externalUrl,
      customTitle: body.customTitle === "" ? null : body.customTitle,
      description: body.description === "" ? null : body.description,
    };

    const validatedData = answerSchema.parse(cleanedBody);

    // If lessonId is provided, automatically set unitId and gradeId from the lesson
    let finalUnitId = validatedData.unitId;
    let finalGradeId = validatedData.gradeId;

    if (validatedData.lessonId) {
      const lesson = await db.lesson.findUnique({
        where: { id: validatedData.lessonId },
        include: { unit: true },
      });
      if (lesson) {
        finalUnitId = lesson.unitId;
        finalGradeId = lesson.unit.gradeId;
      }
    }

    // Convert Egypt time to UTC for storage
    const publishAtUTC = validatedData.publishAt
      ? toUTC(validatedData.publishAt)
      : null;

    // Auto-calculate status based on publishAt date
    const autoStatus = calculateStatus(publishAtUTC, validatedData.status);

    const answer = await db.answer.create({
      data: {
        ...validatedData,
        unitId: finalUnitId,
        gradeId: finalGradeId,
        publishAt: publishAtUTC,
        status: validatedData.status || autoStatus,
      },
      include: {
        lesson: {
          include: {
            unit: {
              include: {
                grade: true,
              },
            },
          },
        },
        unit: {
          include: {
            grade: true,
          },
        },
        grade: true,
      },
    });

    // Log activity with appropriate action
    const activityAction = answer.publishAt ? "SCHEDULE" : "CREATE";
    await logActivity({
      action: activityAction,
      entityType: "answer",
      entityId: answer.id,
      entityName: answer.title,
      userId: session.user.id,
      metadata: answer.publishAt
        ? { publishAt: formatEgyptDate(answer.publishAt) }
        : undefined,
    });

    return apiSuccess(answer, 201);
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error("Validation error:", error.issues);
      return apiValidationError(error.issues);
    }

    console.error("Error creating answer:", error);
    return apiError("حدث خطأ أثناء إنشاء الإجابة");
  }
}
