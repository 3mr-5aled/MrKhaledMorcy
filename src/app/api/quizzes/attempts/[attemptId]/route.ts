import { logActivity } from "@/lib/activity";
import {
  apiError,
  apiSuccess,
  apiValidationError,
  getAuthSession,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { recalculateAttemptTotals, roundToHalf } from "@/lib/quizGrading";
import type { QuestionType } from "@/types/quiz";
import { z } from "zod";

const manualGradeSchema = z.object({
  teacherFeedback: z.string().optional().nullable(),
  grades: z
    .array(
      z.object({
        answerId: z.string().min(1),
        pointsAwarded: z.number().min(0),
        feedback: z.string().optional().nullable(),
      }),
    )
    .default([]),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
) {
  const { attemptId } = await params;
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return unauthorizedResponse();
    }

    const attempt = await db.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        participant: true,
        quiz: {
          select: {
            id: true,
            title: true,
            totalPoints: true,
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
    });

    if (!attempt) {
      return apiError("المحاولة غير موجودة", 404);
    }

    const getOrderKey = (ans: (typeof attempt.answers)[number]) => {
      const snap = ans.questionSnapshot as {
        sectionOrder?: number;
        questionOrder?: number;
      } | null;
      return {
        sec: ans.question?.section?.order ?? snap?.sectionOrder ?? 9999,
        q: ans.question?.order ?? snap?.questionOrder ?? 9999,
      };
    };
    const orderedAnswers = [...attempt.answers].sort((a, b) => {
      const ka = getOrderKey(a);
      const kb = getOrderKey(b);
      return ka.sec - kb.sec || ka.q - kb.q;
    });

    return apiSuccess({
      ...attempt,
      answers: orderedAnswers,
    });
  } catch (error) {
    console.error("Error fetching attempt:", error);
    return apiError("حدث خطأ أثناء جلب تفاصيل المحاولة", 500);
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
) {
  const { attemptId } = await params;
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return unauthorizedResponse();
    }

    const body = await request.json();
    const parsed = manualGradeSchema.safeParse(body);
    if (!parsed.success) {
      return apiValidationError(parsed.error.issues);
    }

    const attempt = await db.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        participant: true,
        quiz: { select: { id: true, title: true } },
        answers: {
          include: { question: true },
        },
      },
    });

    if (!attempt) {
      return apiError("المحاولة غير موجودة", 404);
    }

    const gradeMap = new Map(
      parsed.data.grades.map((g) => [g.answerId, g]),
    );

    const updatedAttempt = await db.$transaction(async (tx) => {
      const summaries: Array<{
        pointsAwarded: number;
        maxPoints: number;
        isManuallyGraded: boolean;
        type: QuestionType;
        hasAcceptedAnswers: boolean;
      }> = [];

      for (const ans of attempt.answers) {
        const snapshot = (ans.questionSnapshot as {
          type?: QuestionType;
          correctAnswers?: string[];
        } | null) ?? {};
        const qType: QuestionType =
          (ans.question?.type as QuestionType) ??
          snapshot.type ??
          "SINGLE_CHOICE";
        const hasAccepted = ans.question
          ? ans.question.correctAnswers.length > 0
          : (snapshot.correctAnswers?.length ?? 0) > 0;

        const gradeInput = gradeMap.get(ans.id);
        if (gradeInput) {
          const clampedPoints = roundToHalf(
            Math.min(ans.maxPoints, Math.max(0, gradeInput.pointsAwarded)),
          );
          const isCorrect =
            ans.maxPoints > 0 && clampedPoints >= ans.maxPoints
              ? true
              : clampedPoints === 0
                ? false
                : null;

          await tx.attemptAnswer.update({
            where: { id: ans.id },
            data: {
              pointsAwarded: clampedPoints,
              isCorrect,
              isManuallyGraded: true,
              feedback:
                gradeInput.feedback !== undefined
                  ? gradeInput.feedback
                  : ans.feedback,
            },
          });

          summaries.push({
            pointsAwarded: clampedPoints,
            maxPoints: ans.maxPoints,
            isManuallyGraded: true,
            type: qType,
            hasAcceptedAnswers: hasAccepted,
          });
        } else {
          summaries.push({
            pointsAwarded: ans.pointsAwarded,
            maxPoints: ans.maxPoints,
            isManuallyGraded: ans.isManuallyGraded,
            type: qType,
            hasAcceptedAnswers: hasAccepted,
          });
        }
      }

      const totals = recalculateAttemptTotals(summaries);

      return tx.quizAttempt.update({
        where: { id: attemptId },
        data: {
          autoScore: totals.autoScore,
          manualScore: totals.manualScore,
          totalScore: totals.totalScore,
          maxScore: totals.maxScore,
          percentage: totals.percentage,
          gradingStatus: totals.gradingStatus,
          ...(parsed.data.teacherFeedback !== undefined && {
            teacherFeedback: parsed.data.teacherFeedback,
          }),
        },
        include: {
          participant: true,
          answers: true,
        },
      });
    });

    await logActivity({
      action: "UPDATE",
      entityType: "quiz_attempt",
      entityId: attemptId,
      entityName: `${attempt.participant.name} - ${attempt.quiz.title}`,
      userId: session.user.id,
      metadata: {
        totalScore: updatedAttempt.totalScore,
        gradingStatus: updatedAttempt.gradingStatus,
      },
    });

    return apiSuccess(updatedAttempt);
  } catch (error) {
    console.error("Error grading attempt:", error);
    return apiError("حدث خطأ أثناء حفظ التصحيح", 500);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
) {
  const { attemptId } = await params;
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return unauthorizedResponse();
    }

    const attempt = await db.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        participant: { select: { name: true } },
        quiz: { select: { title: true } },
      },
    });

    if (!attempt) {
      return apiError("المحاولة غير موجودة", 404);
    }

    await db.quizAttempt.delete({ where: { id: attemptId } });

    await logActivity({
      action: "DELETE",
      entityType: "quiz_attempt",
      entityId: attemptId,
      entityName: `${attempt.participant.name} - ${attempt.quiz.title}`,
      userId: session.user.id,
    });

    return apiSuccess({ success: true });
  } catch (error) {
    console.error("Error deleting attempt:", error);
    return apiError("حدث خطأ أثناء حذف المحاولة", 500);
  }
}
