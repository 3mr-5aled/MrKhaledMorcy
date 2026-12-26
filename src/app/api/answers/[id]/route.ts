import { logActivity } from "@/lib/activity";
import {
  apiError,
  apiSuccess,
  getAuthSession,
  isAdminSession,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
  withAdminGuard,
} from "@/lib/apiResponse";
import {
  normalizeAnswerBody,
  resolveCurriculumPlacement,
  resolveUpdatePublishState,
} from "@/lib/contentPublishing";
import { formatEgyptDate } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import { deleteMediaAsset } from "@/lib/mediaLifecycle";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";
import { isHttpUrl, isSafeMediaPathOrUrl } from "@/lib/urlSafety";
import { NextResponse } from "next/server";
import { z } from "zod";

const answerSchema = z.object({
  title: z.string().min(1).max(300).optional(),
  description: z.string().max(5_000).optional().nullable(),
  type: z
    .enum(["PDF", "IMAGE", "YOUTUBE", "DRIVE", "EXTERNAL_LINK"])
    .optional(),
  url: z
    .string()
    .max(1_000)
    .refine((val) => !val || isSafeMediaPathOrUrl(val), {
      message: "رابط الملف غير صالح",
    })
    .optional(),
  images: z
    .array(
      z
        .string()
        .max(1_000)
        .refine((val) => isSafeMediaPathOrUrl(val), {
          message: "رابط الصورة غير صالح",
        }),
    )
    .max(100)
    .optional(),
  thumbnails: z
    .array(
      z
        .string()
        .max(1_000)
        .refine((val) => isSafeMediaPathOrUrl(val), {
          message: "رابط الصورة المصغرة غير صالح",
        }),
    )
    .max(100)
    .optional(),
  externalUrl: z
    .string()
    .max(1_000)
    .refine((val) => !val || isHttpUrl(val), {
      message: "الرابط الخارجي يجب أن يبدأ بـ http:// أو https://",
    })
    .optional()
    .nullable(),
  lessonId: z.string().optional().nullable(),
  unitId: z.string().optional().nullable(),
  gradeId: z.string().optional().nullable(),
  categoryType: z.enum(["LESSON", "UNIT_EXERCISE", "EXAM", "OTHER"]).optional(),
  customTitle: z.string().optional().nullable(),
  order: z.number().int().min(0).optional(),
  fileSize: z.number().int().optional().nullable(),
  publishAt: z.string().datetime().optional().nullable(),
  status: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED"]).optional(),
  isVisible: z.boolean().optional(),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const isAdmin = isAdminSession(await getAuthSession());
    const answer = await db.answer.findUnique({
      where: { id },
      include: {
        lesson: {
          include: {
            unit: {
              include: {
                grade: true,
              },
            },
          },
        },
        unit: {
          include: {
            grade: true,
          },
        },
        grade: true,
      },
    });

    if (
      !answer ||
      (!isAdmin && (answer.status !== "PUBLISHED" || !answer.isVisible))
    ) {
      return NextResponse.json(
        { error: "الإجابة غير موجودة" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      answer,
      isAdmin ? { headers: PRIVATE_NO_STORE_HEADERS } : undefined,
    );
  } catch (error) {
    console.error("Error fetching answer:", error);
    return NextResponse.json(
      { error: "حدث خطأ أثناء جلب الإجابة" },
      { status: 500 },
    );
  }
}

export const PUT = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (request, { params }, session) => {
    const { id } = await params;

    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.adminPayload,
    );
    if (!bodyResult.ok) return bodyResult.response;
    const validatedData = answerSchema.parse(
      normalizeAnswerBody(bodyResult.data as Record<string, unknown>),
    );

    // Get old answer for comparison
    const oldAnswer = await db.answer.findUnique({
      where: { id },
    });

    if (!oldAnswer) {
      return apiError("الإجابة غير موجودة", 404);
    }

    const publish = resolveUpdatePublishState({
      current: { status: oldAnswer.status, publishAt: oldAnswer.publishAt },
      next: {
        status: validatedData.status,
        publishAt: validatedData.publishAt,
      },
    });

    const placement = await resolveCurriculumPlacement(
      {
        lessonId: validatedData.lessonId,
        unitId: validatedData.unitId,
        gradeId: validatedData.gradeId,
      },
      {
        lessonId: oldAnswer.lessonId,
        unitId: oldAnswer.unitId,
        gradeId: oldAnswer.gradeId,
      },
    );

    // Commit DB update before mutating/deleting storage objects so DB failures never orphan live links
    const answer = await db.answer.update({
      where: { id },
      data: {
        ...validatedData,
        lessonId: placement.lessonId,
        unitId: placement.unitId,
        gradeId: placement.gradeId,
        publishAt: publish.publishAt,
        status: publish.status,
      },
      include: {
        lesson: {
          include: {
            unit: {
              include: {
                grade: true,
              },
            },
          },
        },
        unit: {
          include: {
            grade: true,
          },
        },
        grade: true,
      },
    });

    // Best-effort post-commit cleanup of replaced/removed storage assets
    try {
      if (
        validatedData.url !== undefined &&
        oldAnswer.url &&
        oldAnswer.url !== validatedData.url &&
        (oldAnswer.type === "PDF" || oldAnswer.type === "IMAGE")
      ) {
        await deleteMediaAsset(oldAnswer.url, {
          userId: session.user.id,
          changeReason: "File replaced with new upload",
        });
      }

      if (validatedData.images && oldAnswer.images) {
        const removedImages = oldAnswer.images.filter(
          (img) => !validatedData.images?.includes(img),
        );
        for (const removedImage of removedImages) {
          await deleteMediaAsset(removedImage, {
            userId: session.user.id,
            changeReason: "Image removed from answer",
          });
        }
      }

      if (validatedData.thumbnails && oldAnswer.thumbnails) {
        const removedThumbnails = oldAnswer.thumbnails.filter(
          (thumb) => !validatedData.thumbnails?.includes(thumb),
        );
        for (const removedThumbnail of removedThumbnails) {
          await deleteMediaAsset(removedThumbnail, {
            userId: session.user.id,
            changeReason: "Thumbnail removed from answer",
            deleteThumbnail: false,
          });
        }
      }
    } catch (cleanupError) {
      console.error("Post-update answer media cleanup error:", cleanupError);
    }

    // Log activity (only if not just updating order)
    if (
      validatedData.title ||
      validatedData.url ||
      validatedData.type ||
      validatedData.publishAt !== undefined ||
      validatedData.status !== undefined
    ) {
      await logActivity({
        action: publish.activityAction,
        entityType: "answer",
        entityId: answer.id,
        entityName: answer.title,
        userId: session.user.id,
        metadata:
          publish.activityAction === "RESCHEDULE" && answer.publishAt
            ? { publishAt: formatEgyptDate(answer.publishAt) }
            : undefined,
      });
    }

    return apiSuccess(answer);
  },
  { errorMessage: "حدث خطأ أثناء تحديث الإجابة" },
);

export const DELETE = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }, session) => {
    const { id } = await params;

    // Get answer details before deleting
    const answer = await db.answer.findUnique({
      where: { id },
    });

    if (!answer) {
      return apiError("الإجابة غير موجودة", 404);
    }

    // Delete from database first so DB errors never orphan live links
    await db.answer.delete({
      where: { id },
    });

    // Best-effort post-commit storage cleanup
    try {
      if (answer.type === "PDF" && answer.url) {
        await deleteMediaAsset(answer.url, {
          userId: session.user.id,
          changeReason: "Answer deleted",
        });
      }

      if (answer.type === "IMAGE" && answer.images && answer.images.length > 0) {
        for (const imagePath of answer.images) {
          await deleteMediaAsset(imagePath, {
            userId: session.user.id,
            changeReason: "Answer deleted",
          });
        }
      }

      if (answer.thumbnails && answer.thumbnails.length > 0) {
        for (const thumbnailPath of answer.thumbnails) {
          await deleteMediaAsset(thumbnailPath, {
            userId: session.user.id,
            changeReason: "Answer deleted",
            deleteThumbnail: false,
          });
        }
      }
    } catch (cleanupError) {
      console.error("Post-delete answer media cleanup error:", cleanupError);
    }

    // Log activity
    await logActivity({
      action: "DELETE",
      entityType: "answer",
      entityId: id,
      entityName: answer.title,
      userId: session.user.id,
    });

    return apiSuccess({ success: true });
  },
  { errorMessage: "حدث خطأ أثناء حذف الإجابة" },
);
