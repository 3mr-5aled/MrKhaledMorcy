import { logActivity } from "@/lib/activity";
import {
  apiError,
  apiSuccess,
  apiValidationError,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
  withAdminGuard,
} from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";
import {
  computeManualGradeUpdate,
  recalculateAttemptTotals,
  resolveAnswerQuestionMeta,
} from "@/lib/quizEvaluation";
import type { QuestionType } from "@/types/quiz";
import { z } from "zod";

const manualGradeSchema = z.object({
  teacherFeedback: z.string().max(5_000).optional().nullable(),
  grades: z
    .array(
      z.object({
        answerId: z.string().min(1).max(64),
        pointsAwarded: z.number().min(0).max(1_000),
        feedback: z.string().max(2_000).optional().nullable(),
      }),
    )
    .max(250)
    .default([]),
});

export const GET = withAdminGuard<{ params: Promise<{ attemptId: string }> }>(
  async (_request, { params }) => {
    const { attemptId } = await params;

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

    const orderedAnswers = [...attempt.answers]
      .map((ans) => ({ ans, meta: resolveAnswerQuestionMeta(ans) }))
      .sort((a, b) => a.meta.order - b.meta.order)
      .map(({ ans, meta }) => ({
        ...ans,
        requiresManualGrading: meta.requiresManualGrading,
      }));

    return apiSuccess(
      {
        ...attempt,
        answers: orderedAnswers,
      },
      200,
      PRIVATE_NO_STORE_HEADERS,
    );
  },
  { errorMessage: "حدث خطأ أثناء جلب تفاصيل المحاولة" },
);

export const PUT = withAdminGuard<{ params: Promise<{ attemptId: string }> }>(
  async (request, { params }, session) => {
    const { attemptId } = await params;

    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.adminPayload,
    );
    if (!bodyResult.ok) return bodyResult.response;
    const parsed = manualGradeSchema.safeParse(bodyResult.data);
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
        const meta = resolveAnswerQuestionMeta(ans);

        const gradeInput = gradeMap.get(ans.id);
        if (gradeInput) {
          const updatedGrade = computeManualGradeUpdate(
            ans.maxPoints,
            gradeInput.pointsAwarded,
          );

          await tx.attemptAnswer.update({
            where: { id: ans.id },
            data: {
              pointsAwarded: updatedGrade.pointsAwarded,
              isCorrect: updatedGrade.isCorrect,
              isManuallyGraded: true,
              feedback:
                gradeInput.feedback !== undefined
                  ? gradeInput.feedback
                  : ans.feedback,
            },
          });

          summaries.push({
            pointsAwarded: updatedGrade.pointsAwarded,
            maxPoints: ans.maxPoints,
            isManuallyGraded: true,
            type: meta.type,
            hasAcceptedAnswers: meta.hasAcceptedAnswers,
          });
        } else {
          summaries.push({
            pointsAwarded: ans.pointsAwarded,
            maxPoints: ans.maxPoints,
            isManuallyGraded: ans.isManuallyGraded,
            type: meta.type,
            hasAcceptedAnswers: meta.hasAcceptedAnswers,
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
  },
  { errorMessage: "حدث خطأ أثناء حفظ التصحيح" },
);

export const DELETE = withAdminGuard<{
  params: Promise<{ attemptId: string }>;
}>(
  async (_request, { params }, session) => {
    const { attemptId } = await params;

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
  },
  { errorMessage: "حدث خطأ أثناء حذف المحاولة" },
);
