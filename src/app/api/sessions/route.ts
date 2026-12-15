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
  title: z.string().min(1, "عنوان الحصة مطلوب"),
  slug: z.string().max(20, "الرمز طويل جداً").optional().default(""),
  description: z.string().optional().nullable(),
  sessionLink: z.string().url("رابط الحصة غير صالح"),
  whatsappLink: z.preprocess(
    (value) => (value === "" ? null : value),
    z.string().url("رابط مجموعة الواتساب غير صالح").optional().nullable(),
  ),
  sessionDateTime: z.string().datetime("ميعاد الحصة غير صالح"),
  durationMinutes: z.number().int().min(1).max(600).default(120),
  gradeId: z.string().min(1, "الصف الدراسي مطلوب"),
});

export async function GET(request: Request) {
  try {
    const session = await getAuthSession();
    const isAdmin = isAdminSession(session);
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

    return NextResponse.json(
      sessions.map((item) =>
        mapSessionForResponse(item, { includeLink: isAdmin }),
      ),
    );
  } catch (error) {
    console.error("Error fetching sessions:", error);
    return NextResponse.json(
      { error: "حدث خطأ أثناء جلب الحصص المباشرة" },
      { status: 500 },
    );
  }
}

export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const body = await request.json();
    const validatedData = sessionSchema.parse(body);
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
