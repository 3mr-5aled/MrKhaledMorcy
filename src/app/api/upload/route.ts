import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import { deleteMediaAsset, uploadMediaAsset } from "@/lib/mediaLifecycle";

export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const gradeId = formData.get("gradeId") as string | null;
    const unitId = formData.get("unitId") as string | null;
    const type = formData.get("type") as string | null; // "pdf" or "image"

    if (!file) {
      return apiError("الملف مطلوب", 400);
    }

    if (!gradeId || !unitId) {
      return apiError("معرف المرحلة والوحدة مطلوبان", 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await uploadMediaAsset({
      buffer,
      originalName: file.name,
      usage: "ANSWER",
      kind: type === "pdf" ? "pdf" : "image",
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
