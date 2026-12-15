import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import {
  deleteMediaAsset,
  resolveMediaFolder,
  uploadMediaAsset,
} from "@/lib/mediaLifecycle";

export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const studentId = formData.get("studentId") as string | null;

    if (!file) {
      return apiError("الملف مطلوب", 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const folder = resolveMediaFolder("STUDENT", [studentId || "temp"]);

    const result = await uploadMediaAsset({
      buffer,
      originalName: file.name,
      usage: "STUDENT",
      kind: "image",
      folder,
      linkedRecordId: studentId || null,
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
