import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { deleteMediaAsset, scanMediaOrphans } from "@/lib/mediaLifecycle";
import type { FileType, FileUsage, Prisma } from "@prisma/client";

/**
 * GET /api/files - List and search files
 * Query params:
 * - page (default: 1)
 * - limit (default: 50)
 * - type (PDF, IMAGE, THUMBNAIL)
 * - usedIn (ANSWER, STUDENT, OTHER)
 * - isOrphaned (true, false)
 * - isActive (true, false)
 * - search (search by filename)
 * - sortBy (size, createdAt, updatedAt)
 * - sortOrder (asc, desc)
 */
export const GET = withAdminGuard(
  async (request) => {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");
    const type = searchParams.get("type");
    const usedIn = searchParams.get("usedIn");
    const isOrphaned = searchParams.get("isOrphaned");
    const isActive = searchParams.get("isActive");
    const search = searchParams.get("search");
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortOrder = searchParams.get("sortOrder") || "desc";

    // Build where clause
    const where: Prisma.FileWhereInput = {};
    if (type) where.type = type as FileType;
    if (usedIn) where.usedIn = usedIn as FileUsage;
    if (isOrphaned !== null) where.isOrphaned = isOrphaned === "true";
    if (isActive !== null) where.isActive = isActive === "true";
    if (search) {
      where.OR = [
        { path: { contains: search, mode: "insensitive" } },
        { originalName: { contains: search, mode: "insensitive" } },
      ];
    }

    // Get total count
    const total = await db.file.count({ where });

    // Get files with pagination
    const files = await db.file.findMany({
      where,
      include: {
        uploader: {
          select: { id: true, name: true, email: true },
        },
        versions: {
          select: { id: true, versionNumber: true, createdAt: true },
          orderBy: { versionNumber: "desc" },
        },
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * limit,
      take: limit,
    });

    // Calculate storage statistics
    const stats = await db.file.aggregate({
      where: { isActive: true },
      _sum: { size: true },
      _count: true,
    });

    const orphanedStats = await db.file.aggregate({
      where: { isOrphaned: true, isActive: true },
      _sum: { size: true },
      _count: true,
    });

    return apiSuccess({
      files,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      stats: {
        totalFiles: stats._count || 0,
        totalSize: stats._sum?.size || 0,
        orphanedFiles: orphanedStats._count || 0,
        orphanedSize: orphanedStats._sum?.size || 0,
      },
    });
  },
  { errorMessage: "حدث خطأ أثناء جلب الملفات" },
);

/**
 * DELETE /api/files - Delete single or multiple files
 * Body:
 * - fileIds: string[] - Array of file IDs to delete
 * - reason: string - Reason for deletion
 */
export const DELETE = withAdminGuard(
  async (request, _ctx, session) => {
    const body = await request.json();
    const { fileIds, reason } = body;

    if (!fileIds || !Array.isArray(fileIds) || fileIds.length === 0) {
      return apiError("يجب تحديد ملف واحد على الأقل للحذف", 400);
    }

    const results = {
      success: [] as string[],
      failed: [] as { fileId: string; error: string }[],
    };

    for (const fileId of fileIds) {
      try {
        const file = await db.file.findUnique({
          where: { id: fileId },
        });

        if (!file) {
          results.failed.push({
            fileId,
            error: "الملف غير موجود في قاعدة البيانات",
          });
          continue;
        }

        // Delete with versioning and thumbnail cascade via Media Lifecycle
        const deleteResult = await deleteMediaAsset(file.path, {
          fileId: file.id,
          userId: session.user.id,
          changeReason: reason || "Bulk delete from file manager",
        });

        if (deleteResult.ok) {
          results.success.push(fileId);
        } else {
          results.failed.push({
            fileId,
            error: deleteResult.error,
          });
        }
      } catch (error) {
        results.failed.push({
          fileId,
          error: String(error),
        });
      }
    }

    return apiSuccess({
      message: `تم حذف ${results.success.length} من ${fileIds.length} ملف بنجاح`,
      results,
    });
  },
  { errorMessage: "حدث خطأ أثناء حذف الملفات" },
);

/**
 * POST /api/files - Perform actions (scan for orphans, etc.)
 * Body:
 * - action: "scan" | "link"
 * - fileId: string (for link action)
 * - linkedRecordId: string (for link action)
 * - usedIn: string (for link action)
 */
export const POST = withAdminGuard(
  async (request) => {
    const body = await request.json();
    const { action, fileId, linkedRecordId, usedIn } = body;

    if (action === "scan") {
      const results = await scanMediaOrphans();
      return apiSuccess({
        message: "اكتمل فحص الملفات",
        results,
      });
    } else if (action === "link") {
      // Link file to a record
      if (!fileId || !linkedRecordId || !usedIn) {
        return apiError("جميع الحقول المطلوبة لربط الملف مطلوبة", 400);
      }

      await db.file.update({
        where: { id: fileId },
        data: {
          linkedRecordId,
          usedIn,
          isOrphaned: false,
          updatedAt: new Date(),
        },
      });

      return apiSuccess({
        message: "تم ربط الملف بالسجل بنجاح",
      });
    } else {
      return apiError("الإجراء غير صالح", 400);
    }
  },
  { errorMessage: "حدث خطأ أثناء تنفيذ العملية" },
);
