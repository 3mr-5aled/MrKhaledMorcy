import { logActivity } from "@/lib/activity";
import {
  apiError,
  apiSuccess,
  getAuthSession,
  isAdminSession,
  withAdminGuard,
} from "@/lib/apiResponse";
import { toUTC } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import { mapSessionForResponse } from "@/lib/sessions";
import { NextResponse } from "next/server";
import { z } from "zod";

const sessionSchema = z.object({
  title: z.string().min(1).optional(),
  slug: z.string().max(20).optional(),
  description: z.string().optional().nullable(),
  sessionLink: z.string().url().optional(),
  whatsappLink: z.preprocess(
    (value) => (value === "" ? null : value),
    z.string().url("رابط مجموعة الواتساب غير صالح").optional().nullable(),
  ),
  sessionDateTime: z.string().datetime().optional(),
  durationMinutes: z.number().int().min(1).max(600).optional(),
  gradeId: z.string().min(1).optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  try {
    const session = await getAuthSession();
    const isAdmin = isAdminSession(session);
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
      return NextResponse.json(
        { error: "الحصة المباشرة غير موجودة" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      mapSessionForResponse(liveSession, { includeLink: isAdmin }),
    );
  } catch (error) {
    console.error("Error fetching session:", error);
    return NextResponse.json(
      { error: "حدث خطأ أثناء جلب الحصة المباشرة" },
      { status: 500 },
    );
  }
}

export const PUT = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (request, { params }, session) => {
    const { id } = await params;

    const body = await request.json();
    const validatedData = sessionSchema.parse(body);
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

    const liveSession = await db.liveSession.update({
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
