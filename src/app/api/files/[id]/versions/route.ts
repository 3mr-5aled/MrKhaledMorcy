import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { restoreMediaVersion } from "@/lib/mediaLifecycle";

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

    return apiSuccess({ file });
  },
  { errorMessage: "حدث خطأ أثناء جلب إصدارات الملف" },
);

/**
 * POST /api/files/[id]/versions - Restore a specific version
 * Body:
 * - versionNumber: number - Version number to restore
 */
export const POST = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (request, { params }, session) => {
    const { id } = await params;

    const body = await request.json();
    const { versionNumber } = body;

    if (!versionNumber || typeof versionNumber !== "number") {
      return apiError("يجب تحديد رقم الإصدار", 400);
    }

    // Restore the version
    const result = await restoreMediaVersion(id, versionNumber, session.user.id);

    if (!result.success) {
      return apiError(result.error || "فشل استعادة الإصدار", 400);
    }

    return apiSuccess({
      message: `تم استعادة الإصدار ${versionNumber} بنجاح`,
    });
  },
  { errorMessage: "حدث خطأ أثناء استعادة الإصدار" },
);
