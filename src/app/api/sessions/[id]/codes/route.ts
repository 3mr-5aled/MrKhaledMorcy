import { logActivity } from "@/lib/activity";
import {
  apiError,
  apiSuccess,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
  withAdminGuard,
} from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";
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

    return apiSuccess(payload, 200, PRIVATE_NO_STORE_HEADERS);
  },
  { errorMessage: "حدث خطأ أثناء جلب أكواد الحصة" },
);

export const POST = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (request, { params }, session) => {
    const { id } = await params;

    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.smallPublic,
    );
    if (!bodyResult.ok) return bodyResult.response;
    const { count } = generateCodesSchema.parse(bodyResult.data);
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

    await logActivity({
      action: "CREATE",
      entityType: "session",
      entityId: liveSession.id,
      entityName: `${liveSession.title} (+${result.created} codes)`,
      userId: session.user.id,
    });

    const payload = await getSessionCodesPayload(id);
    return apiSuccess(payload, 201, PRIVATE_NO_STORE_HEADERS);
  },
  { errorMessage: "حدث خطأ أثناء إنشاء أكواد الحصة" },
);

const deleteCodesSchema = z.object({
  codeIds: z.array(z.string().min(1).max(64)).min(1).max(500),
});

export const DELETE = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (request, { params }, session) => {
    const { id } = await params;

    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.adminPayload,
    );
    if (!bodyResult.ok) return bodyResult.response;
    const { codeIds } = deleteCodesSchema.parse(bodyResult.data);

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

    await logActivity({
      action: "DELETE",
      entityType: "session",
      entityId: liveSession.id,
      entityName: `${liveSession.title} (-${codeIds.length} codes)`,
      userId: session.user.id,
    });

    const payload = await getSessionCodesPayload(id);
    return apiSuccess(payload, 200, PRIVATE_NO_STORE_HEADERS);
  },
  { errorMessage: "حدث خطأ أثناء حذف الأكواد" },
);

