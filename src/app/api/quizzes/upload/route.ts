import {
  apiError,
  apiSuccess,
  getAuthSession,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import {
  ALLOWED_FILE_TYPES,
  FILE_SIZE_LIMITS,
  getFileExtension,
  sanitizeFilename,
  validateFileSize,
  validateFileType,
} from "@/lib/fileUtils";
import { getSupabaseClient, getSupabasePublicUrl } from "@/lib/supabase";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";

export async function POST(request: Request) {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return unauthorizedResponse();
    }

    const isProduction =
      process.env.NODE_ENV === "production" ||
      process.env.NETLIFY === "true" ||
      process.env.VERCEL === "1" ||
      !!process.env.AWS_LAMBDA_FUNCTION_NAME;

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const rawQuizId = (formData.get("quizId") as string | null)?.trim() || "draft";
    const quizId = /^[a-zA-Z0-9_-]{1,64}$/.test(rawQuizId) ? rawQuizId : "draft";

    if (!file) {
      return apiError("الملف مطلوب", 400);
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const fileExt = getFileExtension(file.name);

    if (!validateFileType(file.name, ALLOWED_FILE_TYPES.IMAGE)) {
      return apiError(
        `نوع الملف غير مسموح. الأنواع المسموح بها: ${ALLOWED_FILE_TYPES.IMAGE.join(", ")}`,
        400,
      );
    }

    if (!validateFileSize(buffer.length, FILE_SIZE_LIMITS.IMAGE)) {
      const maxSizeMB = FILE_SIZE_LIMITS.IMAGE / (1024 * 1024);
      return apiError(`حجم الملف كبير جداً. الحد الأقصى: ${maxSizeMB}MB`, 400);
    }

    const timestamp = Date.now();
    const baseName = fileExt
      ? file.name.slice(0, -(fileExt.length + 1))
      : file.name;
    const sanitizedName = sanitizeFilename(baseName) || "image";
    const fileName = `${timestamp}-${sanitizedName}.webp`;

    const optimizedBuffer = await sharp(buffer)
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();

    if (isProduction) {
      const supabase = getSupabaseClient();
      const storagePath = `quizzes/${quizId}/${fileName}`;
      const { error } = await supabase.storage
        .from("uploads")
        .upload(storagePath, optimizedBuffer, {
          contentType: "image/webp",
          upsert: false,
        });

      if (error) {
        console.error("Supabase quiz image upload error:", error);
        return apiError(`فشل رفع الصورة: ${error.message}`, 500);
      }

      const publicUrl = getSupabasePublicUrl("uploads", storagePath);
      return apiSuccess({ url: publicUrl, size: optimizedBuffer.length });
    }

    const uploadDir = path.join(process.cwd(), "public", "quizzes", quizId);
    await mkdir(uploadDir, { recursive: true });
    await writeFile(path.join(uploadDir, fileName), optimizedBuffer);

    return apiSuccess({
      url: `/quizzes/${quizId}/${fileName}`,
      size: optimizedBuffer.length,
    });
  } catch (error) {
    console.error("Error uploading quiz image:", error);
    return apiError("حدث خطأ أثناء رفع الصورة", 500);
  }
}
