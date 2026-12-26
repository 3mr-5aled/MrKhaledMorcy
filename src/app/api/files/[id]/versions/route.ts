import { logActivity } from "@/lib/activity";
import {
  apiError,
  apiSuccess,
  apiValidationError,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
  withAdminGuard,
} from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { restoreMediaVersion } from "@/lib/mediaLifecycle";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";
import { z } from "zod";

const restoreVersionSchema = z.object({
  versionNumber: z
    .number()
    .int("رقم الإصدار يجب أن يكون رقماً صحيحاً")
    .min(1, "رقم الإصدار غير صالح"),
});

/**
 * GET /api/files/[id]/versions - Get version history for a file
 */
export const GET = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }) => {
    const { id } = await params;

    const file = await db.file.findUnique({
      where: { id },
      include: {
        versions: {
          include: {
            creator: {
              select: { id: true, name: true, email: true },
            },
          },
          orderBy: { versionNumber: "desc" },
        },
      },
    });

    if (!file) {
      return apiError("الملف غير موجود", 404);
    }

    return apiSuccess({ file }, 200, PRIVATE_NO_STORE_HEADERS);
  },
  { errorMessage: "حدث خطأ أثناء جلب إصدارات الملف" },
);

/**
 * POST /api/files/[id]/versions - Restore a specific version
 */
export const POST = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (request, { params }, session) => {
    const { id } = await params;

    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.smallPublic,
    );
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = restoreVersionSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return apiValidationError(parsed.error.issues);
    }

    const { versionNumber } = parsed.data;
    const result = await restoreMediaVersion(id, versionNumber, session.user.id);

    if (!result.success) {
      return apiError(result.error || "فشل استعادة الإصدار", 400);
    }

    await logActivity({
      action: "UPDATE",
      entityType: "file",
      entityId: id,
      entityName: `Restored version ${versionNumber}`,
      userId: session.user.id,
    });

    return apiSuccess({
      message: `تم استعادة الإصدار ${versionNumber} بنجاح`,
    });
  },
  { errorMessage: "حدث خطأ أثناء استعادة الإصدار" },
);
