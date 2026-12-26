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
import {
  buildCurriculumFilter,
  normalizeAnswerBody,
  resolveCreatePublishState,
  resolveCurriculumPlacement,
} from "@/lib/contentPublishing";
import { formatEgyptDate } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import { isHttpUrl, isSafeMediaPathOrUrl } from "@/lib/urlSafety";
import { z } from "zod";

const safeOptionalMediaUrl = z
  .string()
  .optional()
  .default("")
  .refine((val) => !val || isSafeMediaPathOrUrl(val), {
    message: "رابط الملف غير صالح",
  });

const safeOptionalHttpUrl = z
  .string()
  .optional()
  .nullable()
  .refine((val) => !val || isHttpUrl(val), {
    message: "الرابط الخارجي يجب أن يبدأ بـ http:// أو https://",
  });

const answerSchema = z
  .object({
    title: z.string().min(1, "العنوان مطلوب").max(300),
    description: z.string().max(5_000).optional().nullable(),
    type: z.enum(["PDF", "IMAGE", "YOUTUBE", "DRIVE", "EXTERNAL_LINK"], {
      message: "نوع الإجابة غير صالح",
    }),
    url: safeOptionalMediaUrl,
    images: z
      .array(
        z
          .string()
          .max(1_000)
          .refine((val) => isSafeMediaPathOrUrl(val), {
            message: "رابط الصورة غير صالح",
          }),
      )
      .max(100)
      .optional()
      .default([]),
    thumbnails: z
      .array(
        z
          .string()
          .max(1_000)
          .refine((val) => isSafeMediaPathOrUrl(val), {
            message: "رابط الصورة المصغرة غير صالح",
          }),
      )
      .max(100)
      .optional()
      .default([]),
    externalUrl: safeOptionalHttpUrl,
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
    const isAdmin = isAdminSession(session);

    const { searchParams } = new URL(request.url);
    const lessonId = searchParams.get("lessonId");
    const unitId = searchParams.get("unitId");
    const gradeId = searchParams.get("gradeId");
    const categoryType = searchParams.get("categoryType");

    const answers = await db.answer.findMany({
      where: buildCurriculumFilter({
        lessonId,
        unitId,
        gradeId,
        categoryType,
        isAdmin,
      }),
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

export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.adminPayload,
    );
    if (!bodyResult.ok) return bodyResult.response;
    const validatedData = answerSchema.parse(
      normalizeAnswerBody(bodyResult.data as Record<string, unknown>),
    );

    const placement = await resolveCurriculumPlacement({
      lessonId: validatedData.lessonId,
      unitId: validatedData.unitId,
      gradeId: validatedData.gradeId,
    });

    const publish = resolveCreatePublishState({
      status: validatedData.status,
      publishAt: validatedData.publishAt,
    });

    const answer = await db.answer.create({
      data: {
        ...validatedData,
        lessonId: placement.lessonId,
        unitId: placement.unitId,
        gradeId: placement.gradeId,
        publishAt: publish.publishAt,
        status: publish.status,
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

    await logActivity({
      action: publish.activityAction,
      entityType: "answer",
      entityId: answer.id,
      entityName: answer.title,
      userId: session.user.id,
      metadata: answer.publishAt
        ? { publishAt: formatEgyptDate(answer.publishAt) }
        : undefined,
    });

    return apiSuccess(answer, 201);
  },
  { errorMessage: "حدث خطأ أثناء إنشاء الإجابة" },
);
