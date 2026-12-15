import { apiError, apiSuccess, apiValidationError } from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { normalizeEgyptianPhone } from "@/lib/phoneUtils";
import { evaluateQuizEligibility } from "@/lib/quizEvaluation";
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

    const participant = await db.quizParticipant.findUnique({
      where: { phone: normalizedPhone },
      select: {
        id: true,
        name: true,
        _count: {
          select: {
            attempts: {
              where: { quizId: quiz?.id ?? parsed.data.quizId },
            },
          },
        },
      },
    });

    const attemptsUsed = participant?._count.attempts ?? 0;
    const eligibility = evaluateQuizEligibility(quiz, attemptsUsed);
    if (!eligibility.ok) {
      return apiError(eligibility.error, eligibility.status);
    }

    return apiSuccess({
      allowed: eligibility.allowed,
      attemptsUsed: eligibility.attemptsUsed,
      maxAttempts: eligibility.maxAttempts,
      normalizedPhone,
      participant: participant
        ? {
            name: participant.name,
          }
        : null,
    });
  } catch (error) {
    console.error("Error checking eligibility:", error);
    return apiError("حدث خطأ أثناء التحقق من رقم التليفون", 500);
  }
}
