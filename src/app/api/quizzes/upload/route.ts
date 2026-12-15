import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import { uploadMediaAsset } from "@/lib/mediaLifecycle";

export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const rawQuizId = (formData.get("quizId") as string | null)?.trim() || "draft";
    const quizId = /^[a-zA-Z0-9_-]{1,64}$/.test(rawQuizId) ? rawQuizId : "draft";

    if (!file) {
      return apiError("الملف مطلوب", 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await uploadMediaAsset({
      buffer,
      originalName: file.name,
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
