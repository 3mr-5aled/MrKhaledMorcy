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
import { deleteMediaAsset, scanMediaOrphans } from "@/lib/mediaLifecycle";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";
import type { FileType, FileUsage, Prisma } from "@prisma/client";
import { z } from "zod";

const ALLOWED_FILE_TYPES = new Set<FileType>(["PDF", "IMAGE", "THUMBNAIL"]);
const ALLOWED_FILE_USAGES = new Set<FileUsage>([
  "ANSWER",
  "STUDENT",
  "QUIZ",
  "OTHER",
]);
const ALLOWED_SORT_FIELDS = new Set<"size" | "createdAt" | "updatedAt">([
  "size",
  "createdAt",
  "updatedAt",
]);

const DELETE_CONCURRENCY = 5;

const bulkDeleteSchema = z.object({
  fileIds: z
    .array(z.string().min(1).max(64))
    .min(1, "يجب تحديد ملف واحد على الأقل للحذف")
    .max(100, "الحد الأقصى للحذف الجماعي هو 100 ملف في المرة الواحدة"),
  reason: z.string().max(500, "سبب الحذف طويل جداً").optional(),
});

const fileActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("scan"),
  }),
  z.object({
    action: z.literal("link"),
    fileId: z.string().min(1, "معرف الملف مطلوب").max(64),
    linkedRecordId: z.string().min(1, "معرف السجل مطلوب").max(64),
    usedIn: z.enum(["ANSWER", "STUDENT", "QUIZ", "OTHER"]),
  }),
]);

function parsePositiveInt(
  raw: string | null,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

/**
 * GET /api/files - List and search files with lean version counts & folder stats
 */
export const GET = withAdminGuard(
  async (request) => {
    const { searchParams } = new URL(request.url);
    const page = parsePositiveInt(searchParams.get("page"), 1, 1, 10_000);
    const limit = parsePositiveInt(searchParams.get("limit"), 24, 1, 100);
    const rawType = searchParams.get("type");
    const rawUsedIn = searchParams.get("usedIn");
    const isOrphaned = searchParams.get("isOrphaned");
    const isActive = searchParams.get("isActive");
    const search = searchParams.get("search")?.trim().slice(0, 200) || null;
    const rawSortBy = searchParams.get("sortBy") || "createdAt";
    const rawSortOrder = searchParams.get("sortOrder") || "desc";

    if (rawType && !ALLOWED_FILE_TYPES.has(rawType as FileType)) {
      return apiError("نوع الملف غير صالح", 400);
    }
    if (rawUsedIn && !ALLOWED_FILE_USAGES.has(rawUsedIn as FileUsage)) {
      return apiError("تصنيف الاستخدام غير صالح", 400);
    }

    const sortBy: "size" | "createdAt" | "updatedAt" = ALLOWED_SORT_FIELDS.has(
      rawSortBy as "size" | "createdAt" | "updatedAt",
    )
      ? (rawSortBy as "size" | "createdAt" | "updatedAt")
      : "createdAt";
    const sortOrder: "asc" | "desc" = rawSortOrder === "asc" ? "asc" : "desc";

    // Build where clause
    const where: Prisma.FileWhereInput = {};
    if (rawType) where.type = rawType as FileType;
    if (rawUsedIn) where.usedIn = rawUsedIn as FileUsage;
    if (isOrphaned === "true" || isOrphaned === "false") {
      where.isOrphaned = isOrphaned === "true";
    }
    if (isActive === "true" || isActive === "false") {
      where.isActive = isActive === "true";
    }
    if (search) {
      where.OR = [
        { path: { contains: search, mode: "insensitive" } },
        { originalName: { contains: search, mode: "insensitive" } },
      ];
    }

    const [
      total,
      rawFiles,
      stats,
      orphanedStats,
      usageGroups,
      inactiveCount,
    ] = await Promise.all([
      db.file.count({ where }),
      db.file.findMany({
        where,
        include: {
          uploader: {
            select: { id: true, name: true, email: true },
          },
          _count: {
            select: { versions: true },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.file.aggregate({
        where: { isActive: true },
        _sum: { size: true },
        _count: true,
      }),
      db.file.aggregate({
        where: { isOrphaned: true, isActive: true },
        _sum: { size: true },
        _count: true,
      }),
      db.file.groupBy({
        by: ["usedIn"],
        where: { isActive: true },
        _count: true,
      }),
      db.file.count({
        where: { isActive: false },
      }),
    ]);

    const byUsage: Record<FileUsage, number> = {
      ANSWER: 0,
      STUDENT: 0,
      QUIZ: 0,
      OTHER: 0,
    };
    for (const group of usageGroups) {
      byUsage[group.usedIn] = group._count;
    }

    const files = rawFiles.map(({ _count, ...rest }) => ({
      ...rest,
      versionsCount: _count.versions,
    }));

    return apiSuccess(
      {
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
          inactiveFiles: inactiveCount,
          byUsage,
        },
      },
      200,
      PRIVATE_NO_STORE_HEADERS,
    );
  },
  { errorMessage: "حدث خطأ أثناء جلب الملفات" },
);

/**
 * DELETE /api/files - Delete single or multiple files in bounded parallel batches
 */
export const DELETE = withAdminGuard(
  async (request, _ctx, session) => {
    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.adminPayload,
    );
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = bulkDeleteSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return apiValidationError(parsed.error.issues);
    }

    const { fileIds, reason } = parsed.data;
    const uniqueFileIds = Array.from(new Set(fileIds));

    // Fetch all target file records in a single DB query instead of N roundtrips
    const existingFiles = await db.file.findMany({
      where: { id: { in: uniqueFileIds } },
      select: { id: true, path: true },
    });
    const fileById = new Map(existingFiles.map((f) => [f.id, f]));

    const results = {
      success: [] as string[],
      failed: [] as { fileId: string; error: string }[],
    };

    const existingTargets: Array<{ id: string; path: string }> = [];
    for (const fileId of uniqueFileIds) {
      const found = fileById.get(fileId);
      if (!found) {
        results.failed.push({
          fileId,
          error: "الملف غير موجود في قاعدة البيانات",
        });
      } else {
        existingTargets.push(found);
      }
    }

    // Process storage & DB deletions in bounded parallel batches
    for (let i = 0; i < existingTargets.length; i += DELETE_CONCURRENCY) {
      const batch = existingTargets.slice(i, i + DELETE_CONCURRENCY);
      const batchResults = await Promise.all(
        batch.map(async (file) => {
          try {
            const deleteResult = await deleteMediaAsset(file.path, {
              fileId: file.id,
              userId: session.user.id,
              changeReason: reason || "Bulk delete from file manager",
            });
            return { fileId: file.id, deleteResult };
          } catch (error) {
            console.error(`Failed to delete file ${file.id}:`, error);
            return {
              fileId: file.id,
              deleteResult: { ok: false as const, error: "تعذر حذف الملف" },
            };
          }
        }),
      );

      for (const { fileId, deleteResult } of batchResults) {
        if (deleteResult.ok) {
          results.success.push(fileId);
        } else {
          results.failed.push({
            fileId,
            error: deleteResult.error,
          });
        }
      }
    }

    if (results.success.length > 0) {
      await logActivity({
        action: "DELETE",
        entityType: "file",
        entityName: `Bulk delete (${results.success.length} file(s))`,
        userId: session.user.id,
      });
    }

    return apiSuccess({
      message: `تم حذف ${results.success.length} من ${uniqueFileIds.length} ملف بنجاح`,
      results,
    });
  },
  { errorMessage: "حدث خطأ أثناء حذف الملفات" },
);

/**
 * POST /api/files - Perform actions (scan for orphans, link file to record)
 */
export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.smallPublic,
    );
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = fileActionSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return apiValidationError(parsed.error.issues);
    }

    if (parsed.data.action === "scan") {
      const results = await scanMediaOrphans();
      return apiSuccess({
        message: "اكتمل فحص الملفات",
        results,
      });
    }

    const { fileId, linkedRecordId, usedIn } = parsed.data;
    const updated = await db.file.update({
      where: { id: fileId },
      data: {
        linkedRecordId,
        usedIn,
        isOrphaned: false,
        updatedAt: new Date(),
      },
    });

    await logActivity({
      action: "UPDATE",
      entityType: "file",
      entityId: updated.id,
      entityName: `Linked ${updated.originalName} -> ${usedIn}:${linkedRecordId}`,
      userId: session.user.id,
    });

    return apiSuccess({
      message: "تم ربط الملف بالسجل بنجاح",
    });
  },
  { errorMessage: "حدث خطأ أثناء تنفيذ العملية" },
);
