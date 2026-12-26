import { logActivity } from "@/lib/activity";
import { apiSuccess, withCronGuard } from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { runScheduledMediaCleanup } from "@/lib/mediaLifecycle";

const handleCleanupFiles = withCronGuard(
  async () => {
    const results = await runScheduledMediaCleanup();

    try {
      const adminUser =
        (await db.user.findFirst({ where: { role: "SUPER_ADMIN" } })) ??
        (await db.user.findFirst({ where: { role: "ADMIN" } }));

      if (adminUser) {
        await logActivity({
          action: "DELETE",
          entityType: "file",
          entityName: `Scheduled cleanup: ${results.orphanedFilesDeleted} orphaned files, ${results.versionsDeleted} old versions`,
          userId: adminUser.id,
        });
      }
    } catch (error) {
      console.error("Error logging cleanup activity:", error);
    }

    return apiSuccess({
      success: true,
      message: "Cleanup completed successfully",
      results,
    });
  },
  { errorMessage: "Cleanup failed" },
);

export const GET = handleCleanupFiles;
export const POST = handleCleanupFiles;
