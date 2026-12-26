import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import {
  deleteMediaAsset,
  FILE_SIZE_LIMITS,
  isSafeFolderSegment,
  uploadMediaAsset,
} from "@/lib/mediaLifecycle";

export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const formData = await request.formData();
    const rawFile = formData.get("file");
    const gradeId = formData.get("gradeId");
    const unitId = formData.get("unitId");
    const type = formData.get("type"); // "pdf" or "image"

    if (!(rawFile instanceof File)) {
      return apiError("الملف مطلوب", 400);
    }

    if (
      typeof gradeId !== "string" ||
      typeof unitId !== "string" ||
      !isSafeFolderSegment(gradeId) ||
      !isSafeFolderSegment(unitId)
    ) {
      return apiError("معرف المرحلة أو الوحدة غير صالح", 400);
    }

    const kind = type === "pdf" ? "pdf" : "image";
    const maxSize =
      kind === "pdf" ? FILE_SIZE_LIMITS.PDF : FILE_SIZE_LIMITS.IMAGE;
    if (rawFile.size > maxSize) {
      const maxSizeMB = maxSize / (1024 * 1024);
      return apiError(`حجم الملف كبير جداً. الحد الأقصى: ${maxSizeMB}MB`, 413);
    }

    const buffer = Buffer.from(await rawFile.arrayBuffer());
    const result = await uploadMediaAsset({
      buffer,
      originalName: rawFile.name,
      usage: "ANSWER",
      kind,
      folder: `answers/${gradeId}/${unitId}`,
      linkedRecordId: null,
      uploadedBy: session.user.id,
    });

    if (!result.ok) {
      return apiError(result.error, result.status);
    }

    return apiSuccess(result.data);
  },
  { errorMessage: "حدث خطأ أثناء رفع الملف" },
);

export const DELETE = withAdminGuard(
  async (request, _ctx, session) => {
    const { searchParams } = new URL(request.url);
    const filePath = searchParams.get("path");

    if (!filePath) {
      return apiError("مسار الملف مطلوب", 400);
    }

    const result = await deleteMediaAsset(filePath, {
      userId: session.user.id,
      changeReason: "File deleted via upload endpoint",
      allowedPrefixes: ["answers/"],
    });

    if (!result.ok) {
      return apiError(result.error, result.status);
    }

    return apiSuccess({ message: "تم حذف الملف بنجاح" });
  },
  { errorMessage: "حدث خطأ أثناء حذف الملف" },
);
