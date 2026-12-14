import { apiError, apiSuccess, apiValidationError } from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { normalizeEgyptianPhone } from "@/lib/phoneUtils";
import { z } from "zod";

const checkSchema = z.object({
  quizId: z.string().min(1, "معرف الاختبار مطلوب"),
  phone: z.string().min(1, "رقم التليفون مطلوب"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = checkSchema.safeParse(body);
    if (!parsed.success) {
      return apiValidationError(parsed.error.issues);
    }

    const normalizedPhone = normalizeEgyptianPhone(parsed.data.phone);
    if (!normalizedPhone) {
      return apiError("يرجى إدخال رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01)", 400);
    }

    const quiz = await db.quiz.findUnique({
      where: { id: parsed.data.quizId },
      select: {
        id: true,
        mode: true,
        status: true,
        isVisible: true,
        maxAttempts: true,
      },
    });

    if (!quiz || !quiz.isVisible || quiz.status !== "PUBLISHED") {
      return apiError("الاختبار غير متاح حالياً", 404);
    }

    if (quiz.mode !== "NATIVE") {
      return apiError("هذا الاختبار غير مخصص للنظام التفاعلي", 400);
    }

    const participant = await db.quizParticipant.findUnique({
      where: { phone: normalizedPhone },
      select: {
        id: true,
        name: true,
        parentPhone: true,
        _count: {
          select: {
            attempts: {
              where: { quizId: quiz.id },
            },
          },
        },
      },
    });

    const attemptsUsed = participant?._count.attempts ?? 0;
    const allowed =
      quiz.maxAttempts === 0 || attemptsUsed < quiz.maxAttempts;

    return apiSuccess({
      allowed,
      attemptsUsed,
      maxAttempts: quiz.maxAttempts,
      normalizedPhone,
      participant: participant
        ? {
            name: participant.name,
            parentPhone: participant.parentPhone,
          }
        : null,
    });
  } catch (error) {
    console.error("Error checking eligibility:", error);
    return apiError("حدث خطأ أثناء التحقق من رقم التليفون", 500);
  }
}
