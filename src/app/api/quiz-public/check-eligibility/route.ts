import {
  apiError,
  apiSuccess,
  apiValidationError,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
} from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { validateEgyptianPhone } from "@/lib/phoneUtils";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";
import { evaluateQuizEligibility } from "@/lib/quizEvaluation";
import { z } from "zod";

const checkSchema = z.object({
  quizId: z
    .string()
    .min(1, "معرف الاختبار مطلوب")
    .max(64, "معرف الاختبار غير صالح"),
  phone: z
    .string()
    .min(1, "رقم التليفون مطلوب")
    .max(32, "رقم التليفون طويل جداً"),
});

export async function POST(request: Request) {
  try {
    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.smallPublic,
    );
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = checkSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return apiValidationError(parsed.error.issues);
    }

    const phoneCheck = validateEgyptianPhone(
      parsed.data.phone,
      "رقم موبايل الطالب",
    );
    if (!phoneCheck.ok) {
      return apiError(phoneCheck.error, 400);
    }
    const normalizedPhone = phoneCheck.normalized;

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

    return apiSuccess(
      {
        allowed: eligibility.allowed,
        attemptsUsed: eligibility.attemptsUsed,
        maxAttempts: eligibility.maxAttempts,
        normalizedPhone,
        participant: participant
          ? {
              name: participant.name,
            }
          : null,
      },
      200,
      PRIVATE_NO_STORE_HEADERS,
    );
  } catch (error) {
    console.error("Error checking eligibility:", error);
    return apiError("حدث خطأ أثناء التحقق من رقم التليفون", 500);
  }
}
