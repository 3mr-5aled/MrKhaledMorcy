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
  title: z.string().min(1).max(200).optional(),
  slug: z.string().max(20).optional(),
  description: z.string().max(3_000).optional().nullable(),
  sessionLink: z
    .string()
    .max(1_000)
    .refine((val) => isHttpUrl(val), "رابط الحصة غير صالح")
    .optional(),
  whatsappLink: z.preprocess(
    (value) => (value === "" ? null : value),
    z
      .string()
      .max(1_000)
      .refine((val) => isHttpUrl(val), "رابط مجموعة الواتساب غير صالح")
      .optional()
      .nullable(),
  ),
  sessionDateTime: z.string().datetime().optional(),
  durationMinutes: z.number().int().min(1).max(600).optional(),
  gradeId: z.string().min(1).max(64).optional(),
});

export const GET = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }) => {
    const { id } = await params;
    const liveSession = await db.liveSession.findUnique({
      where: { id },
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

    if (!liveSession) {
      return apiError("الحصة المباشرة غير موجودة", 404);
    }

    return apiSuccess(
      mapSessionForResponse(liveSession, { includeLink: true }),
      200,
      PRIVATE_NO_STORE_HEADERS,
    );
  },
  { errorMessage: "حدث خطأ أثناء جلب الحصة المباشرة" },
);

export const PUT = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (request, { params }, session) => {
    const { id } = await params;

    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.adminPayload,
    );
    if (!bodyResult.ok) return bodyResult.response;
    const validatedData = sessionSchema.parse(bodyResult.data);
    const oldSession = await db.liveSession.findUnique({ where: { id } });

    if (!oldSession) {
      return apiError("الحصة المباشرة غير موجودة", 404);
    }

    if (validatedData.gradeId) {
      const grade = await db.grade.findUnique({
        where: { id: validatedData.gradeId },
      });

      if (!grade) {
        return apiError("الصف الدراسي غير موجود", 404);
      }
    }

    const gradeChanged =
      validatedData.gradeId !== undefined &&
      validatedData.gradeId !== oldSession.gradeId;

    const liveSession = await db.$transaction(async (tx) => {
      if (gradeChanged && validatedData.gradeId) {
        await tx.sessionCode.updateMany({
          where: { sessionId: id },
          data: { gradeId: validatedData.gradeId },
        });
      }

      return tx.liveSession.update({
        where: { id },
        data: {
          ...validatedData,
          ...(validatedData.slug !== undefined && {
            slug: validatedData.slug.trim().toUpperCase(),
          }),
          ...(validatedData.description !== undefined && {
            description: validatedData.description || null,
          }),
          ...(validatedData.sessionDateTime !== undefined && {
            sessionDateTime:
              toUTC(validatedData.sessionDateTime) || oldSession.sessionDateTime,
          }),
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
    });

    await logActivity({
      action: "UPDATE",
      entityType: "session",
      entityId: liveSession.id,
      entityName: liveSession.title,
      userId: session.user.id,
    });

    return apiSuccess(
      mapSessionForResponse(liveSession, { includeLink: true }),
    );
  },
  { errorMessage: "حدث خطأ أثناء تحديث الحصة المباشرة" },
);

export const DELETE = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }, session) => {
    const { id } = await params;

    const liveSession = await db.liveSession.findUnique({ where: { id } });

    if (!liveSession) {
      return apiError("الحصة المباشرة غير موجودة", 404);
    }

    await db.liveSession.delete({ where: { id } });

    await logActivity({
      action: "DELETE",
      entityType: "session",
      entityId: id,
      entityName: liveSession.title,
      userId: session.user.id,
    });

    return apiSuccess({ success: true });
  },
  { errorMessage: "حدث خطأ أثناء حذف الحصة المباشرة" },
);
