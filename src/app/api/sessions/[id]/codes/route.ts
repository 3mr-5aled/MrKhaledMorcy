import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import { db } from "@/lib/db";
import {
  computeCodesSummary,
  generateUniqueSessionCodes,
} from "@/lib/sessions";
import { z } from "zod";

const generateCodesSchema = z.object({
  count: z.number().int().min(1).max(500),
});

async function getSessionCodesPayload(sessionId: string) {
  const [session, codes] = await Promise.all([
    db.liveSession.findUnique({
      where: { id: sessionId },
      include: { grade: true },
    }),
    db.sessionCode.findMany({
      where: { sessionId },
      orderBy: { createdAt: "asc" },
      include: {
        attendance: true,
        grade: true,
      },
    }),
  ]);

  if (!session) return null;

  return {
    session,
    codes,
    analytics: computeCodesSummary(codes),
  };
}

export const GET = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }) => {
    const { id } = await params;

    const payload = await getSessionCodesPayload(id);

    if (!payload) {
      return apiError("الحصة المباشرة غير موجودة", 404);
    }

    return apiSuccess(payload);
  },
  { errorMessage: "حدث خطأ أثناء جلب أكواد الحصة" },
);

export const POST = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const { id } = await params;

    const body = await request.json();
    const { count } = generateCodesSchema.parse(body);
    const liveSession = await db.liveSession.findUnique({
      where: { id },
      include: { grade: true },
    });

    if (!liveSession) {
      return apiError("الحصة المباشرة غير موجودة", 404);
    }

    const result = await generateUniqueSessionCodes({
      sessionId: liveSession.id,
      gradeId: liveSession.gradeId,
      sessionSlug: liveSession.slug,
      count,
    });

    if (!result.ok) {
      return apiError(result.error, 409);
    }

    const payload = await getSessionCodesPayload(id);
    return apiSuccess(payload, 201);
  },
  { errorMessage: "حدث خطأ أثناء إنشاء أكواد الحصة" },
);

const deleteCodesSchema = z.object({
  codeIds: z.array(z.string()).min(1),
});

export const DELETE = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const { id } = await params;

    const body = await request.json();
    const { codeIds } = deleteCodesSchema.parse(body);

    const liveSession = await db.liveSession.findUnique({
      where: { id },
    });

    if (!liveSession) {
      return apiError("الحصة المباشرة غير موجودة", 404);
    }

    await db.sessionCode.deleteMany({
      where: {
        id: { in: codeIds },
        sessionId: id,
      },
    });

    const payload = await getSessionCodesPayload(id);
    return apiSuccess(payload);
  },
  { errorMessage: "حدث خطأ أثناء حذف الأكواد" },
);

