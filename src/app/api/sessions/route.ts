import { logActivity } from "@/lib/activity";
import {
  apiError,
  apiSuccess,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
  withAdminGuard,
} from "@/lib/apiResponse";
import { toUTC } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";
import { mapSessionForResponse } from "@/lib/sessions";
import { isHttpUrl } from "@/lib/urlSafety";
import { z } from "zod";

const sessionSchema = z.object({
  title: z.string().min(1, "عنوان الحصة مطلوب").max(200),
  slug: z.string().max(20, "الرمز طويل جداً").optional().default(""),
  description: z.string().max(3_000).optional().nullable(),
  sessionLink: z
    .string()
    .max(1_000)
    .refine((val) => isHttpUrl(val), "رابط الحصة غير صالح"),
  whatsappLink: z.preprocess(
    (value) => (value === "" ? null : value),
    z
      .string()
      .max(1_000)
      .refine((val) => isHttpUrl(val), "رابط مجموعة الواتساب غير صالح")
      .optional()
      .nullable(),
  ),
  sessionDateTime: z.string().datetime("ميعاد الحصة غير صالح"),
  durationMinutes: z.number().int().min(1).max(600).default(120),
  gradeId: z.string().min(1, "الصف الدراسي مطلوب").max(64),
});

export const GET = withAdminGuard(
  async (request) => {
    const { searchParams } = new URL(request.url);
    const gradeId = searchParams.get("gradeId");

    const sessions = await db.liveSession.findMany({
      where: {
        ...(gradeId && { gradeId }),
      },
      orderBy: { sessionDateTime: "desc" },
      include: {
        grade: true,
        _count: {
          select: {
            codes: true,
            attendance: true,
          },
        },
      },
    });

    return apiSuccess(
      sessions.map((item) =>
        mapSessionForResponse(item, { includeLink: true }),
      ),
      200,
      PRIVATE_NO_STORE_HEADERS,
    );
  },
  { errorMessage: "حدث خطأ أثناء جلب الحصص المباشرة" },
);

export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.adminPayload,
    );
    if (!bodyResult.ok) return bodyResult.response;
    const validatedData = sessionSchema.parse(bodyResult.data);
    const grade = await db.grade.findUnique({
      where: { id: validatedData.gradeId },
    });

    if (!grade) {
      return apiError("الصف الدراسي غير موجود", 404);
    }

    const liveSession = await db.liveSession.create({
      data: {
        ...validatedData,
        slug: validatedData.slug.trim().toUpperCase(),
        description: validatedData.description || null,
        sessionDateTime: toUTC(validatedData.sessionDateTime) || new Date(),
      },
      include: {
        grade: true,
        _count: {
          select: {
            codes: true,
            attendance: true,
          },
        },
      },
    });

    await logActivity({
      action: "CREATE",
      entityType: "session",
      entityId: liveSession.id,
      entityName: liveSession.title,
      userId: session.user.id,
    });

    return apiSuccess(
      mapSessionForResponse(liveSession, { includeLink: true }),
      201,
    );
  },
  { errorMessage: "حدث خطأ أثناء إنشاء الحصة المباشرة" },
);
