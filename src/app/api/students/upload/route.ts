import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import {
  deleteMediaAsset,
  FILE_SIZE_LIMITS,
  isSafeFolderSegment,
  resolveMediaFolder,
  uploadMediaAsset,
} from "@/lib/mediaLifecycle";

export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const formData = await request.formData();
    const rawFile = formData.get("file");
    const rawStudentId = formData.get("studentId");

    if (!(rawFile instanceof File)) {
      return apiError("الملف مطلوب", 400);
    }

    const trimmedStudentId =
      typeof rawStudentId === "string" ? rawStudentId.trim() : "";
    if (trimmedStudentId && !isSafeFolderSegment(trimmedStudentId)) {
      return apiError("معرف الطالب غير صالح", 400);
    }

    if (rawFile.size > FILE_SIZE_LIMITS.IMAGE) {
      const maxSizeMB = FILE_SIZE_LIMITS.IMAGE / (1024 * 1024);
      return apiError(`حجم الملف كبير جداً. الحد الأقصى: ${maxSizeMB}MB`, 413);
    }

    const buffer = Buffer.from(await rawFile.arrayBuffer());
    const folder = resolveMediaFolder("STUDENT", [trimmedStudentId || "temp"]);

    const result = await uploadMediaAsset({
      buffer,
      originalName: rawFile.name,
      usage: "STUDENT",
      kind: "image",
      folder,
      linkedRecordId: trimmedStudentId || null,
      uploadedBy: session.user.id,
    });

    if (!result.ok) {
      return apiError(result.error, result.status);
    }

    return apiSuccess(result.data);
  },
  { errorMessage: "حدث خطأ أثناء رفع صورة الطالب" },
);

export const DELETE = withAdminGuard(
  async (request, _ctx, session) => {
    const { searchParams } = new URL(request.url);
    const imagePath = searchParams.get("path");

    if (!imagePath) {
      return apiError("مسار الصورة مطلوب", 400);
    }

    const result = await deleteMediaAsset(imagePath, {
      userId: session.user.id,
      changeReason: "Student image deleted via upload endpoint",
      allowedPrefixes: ["images/students/", "students/"],
    });

    if (!result.ok) {
      return apiError(result.error, result.status);
    }

    return apiSuccess({ success: true });
  },
  { errorMessage: "حدث خطأ أثناء حذف الصورة" },
);
