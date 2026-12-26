import {
  apiError,
  apiSuccess,
  apiValidationError,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
} from "@/lib/apiResponse";
import { db } from "@/lib/db";
import bcrypt from "bcrypt";
import { z } from "zod";

const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("البريد الإلكتروني غير صالح")
    .max(254, "البريد الإلكتروني طويل جداً"),
  password: z
    .string()
    .min(12, "كلمة المرور يجب أن تكون 12 حرفاً على الأقل")
    .max(72, "كلمة المرور يجب ألا تتجاوز 72 حرفاً"),
  name: z
    .string()
    .trim()
    .min(1, "الاسم غير صالح")
    .max(100, "الاسم طويل جداً")
    .optional(),
});

export async function POST(request: Request) {
  try {
    // SECURITY: Disable public registration in production
    // Only allow registration if ALLOW_REGISTRATION env var is explicitly set to "true"
    if (process.env.ALLOW_REGISTRATION !== "true") {
      return apiError("Registration is disabled", 403);
    }

    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.smallPublic,
    );
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = registerSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return apiValidationError(parsed.error.issues);
    }

    const { email, password, name } = parsed.data;

    const existingUser = await db.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return apiError("المستخدم مسجل بالفعل", 409);
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await db.user.create({
      data: {
        email,
        name: name || "Admin",
        password: hashedPassword,
        role: "ADMIN",
      },
    });

    return apiSuccess(
      {
        message: "تم إنشاء الحساب بنجاح",
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
        },
      },
      201,
    );
  } catch (error) {
    console.error("Registration error:", error);
    return apiError("حدث خطأ أثناء إنشاء الحساب", 500);
  }
}
