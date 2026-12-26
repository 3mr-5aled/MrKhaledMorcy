import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import {
  FILE_SIZE_LIMITS,
  isSafeFolderSegment,
  uploadMediaAsset,
} from "@/lib/mediaLifecycle";

export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const formData = await request.formData();
    const rawFile = formData.get("file");
    const rawQuizId = formData.get("quizId");
    const trimmedQuizId =
      typeof rawQuizId === "string" ? rawQuizId.trim() : "";
    const quizId = isSafeFolderSegment(trimmedQuizId) ? trimmedQuizId : "draft";

    if (!(rawFile instanceof File)) {
      return apiError("الملف مطلوب", 400);
    }

    if (rawFile.size > FILE_SIZE_LIMITS.IMAGE) {
      const maxSizeMB = FILE_SIZE_LIMITS.IMAGE / (1024 * 1024);
      return apiError(`حجم الملف كبير جداً. الحد الأقصى: ${maxSizeMB}MB`, 413);
    }

    const buffer = Buffer.from(await rawFile.arrayBuffer());
    const result = await uploadMediaAsset({
      buffer,
      originalName: rawFile.name,
      usage: "QUIZ",
      kind: "image",
      folder: `quizzes/${quizId}`,
      linkedRecordId: quizId === "draft" ? null : quizId,
      uploadedBy: session.user.id,
    });

    if (!result.ok) {
      return apiError(result.error, result.status);
    }

    return apiSuccess({
      url: result.data.path,
      size: result.data.size,
    });
  },
  { errorMessage: "حدث خطأ أثناء رفع الصورة" },
);
