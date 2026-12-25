import { apiError, apiSuccess } from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { validateEgyptianPhone } from "@/lib/phoneUtils";
import {
  computeParticipantAveragePercentage,
  projectPublicAttemptResult,
} from "@/lib/quizEvaluation";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawPhone = searchParams.get("phone") || "";
    const phoneCheck = validateEgyptianPhone(rawPhone, "رقم الموبايل");

    if (!phoneCheck.ok) {
      return apiError(phoneCheck.error, 400);
    }
    const normalizedPhone = phoneCheck.normalized;

    const participant = await db.quizParticipant.findUnique({
      where: { phone: normalizedPhone },
      include: {
        grade: { select: { id: true, name: true } },
        attempts: {
          orderBy: { submittedAt: "desc" },
          include: {
            quiz: {
              select: {
                id: true,
                title: true,
                categoryType: true,
                resultVisibility: true,
              },
            },
            answers: {
              include: {
                question: {
                  include: {
                    section: { select: { order: true } },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!participant) {
      return apiSuccess({
        found: false,
        phone: normalizedPhone,
        participant: null,
        attempts: [],
      });
    }

    const formattedAttempts = participant.attempts.map((attempt) =>
      projectPublicAttemptResult({
        quiz: attempt.quiz,
        attempt,
      }),
    );

    const averagePercentage =
      computeParticipantAveragePercentage(formattedAttempts);

    return apiSuccess({
      found: true,
      phone: normalizedPhone,
      participant: {
        id: participant.id,
        name: participant.name,
        phone: participant.phone,
        grade: participant.grade,
        totalAttempts: participant.attempts.length,
        averagePercentage,
      },
      attempts: formattedAttempts,
    });
  } catch (error) {
    console.error("Error fetching public quiz results:", error);
    return apiError("حدث خطأ أثناء البحث عن النتائج", 500);
  }
}
