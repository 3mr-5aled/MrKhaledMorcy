import {
  apiError,
  apiSuccess,
  apiValidationError,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
} from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { validateEgyptianPhone } from "@/lib/phoneUtils";
import { QUIZ_LIMITS } from "@/lib/quizAuthoring";
import {
  evaluateQuizEligibility,
  gradeQuestionAnswer,
  projectPublicAttemptResult,
  recalculateAttemptTotals,
} from "@/lib/quizEvaluation";
import type { QuestionType } from "@/types/quiz";
import type { Prisma } from "@prisma/client";
import { z } from "zod";

const submitAttemptSchema = z.object({
  quizId: z
    .string()
    .min(1, "معرف الاختبار مطلوب")
    .max(64, "معرف الاختبار غير صالح"),
  name: z
    .string()
    .trim()
    .min(2, "يرجى كتابة اسمك بالكامل")
    .max(QUIZ_LIMITS.maxStudentNameLength, "الاسم طويل جداً"),
  phone: z.string().min(1, "رقم التليفون مطلوب").max(32, "رقم التليفون طويل جداً"),
  parentPhone: z
    .string()
    .max(32, "رقم ولي الأمر طويل جداً")
    .optional()
    .nullable(),
  startedAt: z.string().datetime("توقيت البداية غير صالح").optional().nullable(),
  answers: z
    .array(
      z.object({
        questionId: z
          .string()
          .min(1, "معرف السؤال مطلوب")
          .max(64, "معرف السؤال غير صالح"),
        selectedOptions: z
          .array(z.string().max(64, "معرف الاختيار غير صالح"))
          .max(QUIZ_LIMITS.maxSelectedOptions, "عدد الاختيارات المحددة يتجاوز الحد المسموح")
          .optional()
          .default([]),
        textAnswer: z
          .string()
          .max(
            QUIZ_LIMITS.maxTextAnswerLength,
            "الإجابة النصية تجاوزت الحد المسموح",
          )
          .optional()
          .nullable(),
      }),
    )
    .max(QUIZ_LIMITS.maxAttemptAnswers, "عدد الإجابات يتجاوز الحد المسموح")
    .default([]),
});

export async function POST(request: Request) {
  try {
    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.quizAttempt,
    );
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = submitAttemptSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return apiValidationError(parsed.error.issues);
    }

    const data = parsed.data;
    const phoneCheck = validateEgyptianPhone(data.phone, "رقم موبايل الطالب");
    if (!phoneCheck.ok) {
      return apiError(phoneCheck.error, 400);
    }
    const normalizedPhone = phoneCheck.normalized;

    let normalizedParentPhone: string | null = null;
    if (data.parentPhone && data.parentPhone.trim() !== "") {
      const parentCheck = validateEgyptianPhone(
        data.parentPhone,
        "رقم واتساب ولي الأمر",
      );
      if (!parentCheck.ok) {
        return apiError(parentCheck.error, 400);
      }
      normalizedParentPhone = parentCheck.normalized;
    }

    const quiz = await db.quiz.findUnique({
      where: { id: data.quizId },
      include: {
        questions: {
          include: {
            section: { select: { order: true } },
          },
          orderBy: [{ section: { order: "asc" } }, { order: "asc" }],
        },
      },
    });

    const eligibility = evaluateQuizEligibility(quiz, 0);
    if (!eligibility.ok || !quiz) {
      return apiError(
        eligibility.ok ? "الاختبار غير متاح حالياً" : eligibility.error,
        eligibility.ok ? 404 : eligibility.status,
      );
    }

    const answerInputMap = new Map(
      data.answers.map((a) => [a.questionId, a]),
    );

    const submittedAtDate = new Date();
    const rawStarted = data.startedAt ? new Date(data.startedAt) : submittedAtDate;
    const isValidStarted = !Number.isNaN(rawStarted.getTime());
    const minAllowedStart = new Date(
      submittedAtDate.getTime() - 24 * 60 * 60 * 1000,
    );
    const startedAtDate =
      !isValidStarted || rawStarted > submittedAtDate
        ? submittedAtDate
        : rawStarted < minAllowedStart
          ? minAllowedStart
          : rawStarted;

    const timeSpentSeconds = Math.max(
      0,
      Math.round((submittedAtDate.getTime() - startedAtDate.getTime()) / 1000),
    );

    const result = await db.$transaction(async (tx) => {
      // Lock per-phone first to serialize concurrent first-time participant creation
      // across different quizzes, then lock per-(quiz, phone) for attempt quota enforcement.
      const participantLockKey = `participant:${normalizedPhone}`;
      const quizLockKey = `quiz:${quiz.id}:${normalizedPhone}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${participantLockKey}))`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${quizLockKey}))`;

      const existingParticipant = await tx.quizParticipant.findUnique({
        where: { phone: normalizedPhone },
      });

      let previousAttemptsCount = 0;
      if (existingParticipant) {
        previousAttemptsCount = await tx.quizAttempt.count({
          where: {
            quizId: quiz.id,
            participantId: existingParticipant.id,
          },
        });

        if (
          quiz.maxAttempts > 0 &&
          previousAttemptsCount >= quiz.maxAttempts
        ) {
          return { limitExceeded: true as const };
        }
      }

      const participant = await tx.quizParticipant.upsert({
        where: { phone: normalizedPhone },
        create: {
          phone: normalizedPhone,
          name: data.name,
          parentPhone: normalizedParentPhone,
          gradeId: quiz.gradeId ?? null,
        },
        update: {
          ...(!existingParticipant?.name.trim() && { name: data.name }),
          ...(!existingParticipant?.parentPhone &&
            normalizedParentPhone !== null && {
              parentPhone: normalizedParentPhone,
            }),
          ...(!existingParticipant?.gradeId &&
            quiz.gradeId && { gradeId: quiz.gradeId }),
        },
      });

      const gradedRows = quiz.questions.map((q) => {
        const input = answerInputMap.get(q.id);
        const selectedOptions = input?.selectedOptions ?? [];
        const textAnswer = input?.textAnswer ?? null;

        const outcome = gradeQuestionAnswer(
          {
            id: q.id,
            type: q.type as QuestionType,
            points: q.points,
            correctAnswers: q.correctAnswers,
          },
          { selectedOptions, textAnswer },
        );

        return {
          question: q,
          selectedOptions,
          textAnswer,
          outcome,
        };
      });

      const totals = recalculateAttemptTotals(
        gradedRows.map((row) => ({
          pointsAwarded: row.outcome.pointsAwarded,
          maxPoints: row.outcome.maxPoints,
          isManuallyGraded: false,
          type: row.question.type as QuestionType,
          hasAcceptedAnswers: row.question.correctAnswers.length > 0,
        })),
      );

      const attempt = await tx.quizAttempt.create({
        data: {
          quizId: quiz.id,
          participantId: participant.id,
          attemptNumber: previousAttemptsCount + 1,
          startedAt: startedAtDate,
          submittedAt: submittedAtDate,
          timeSpentSeconds,
          autoScore: totals.autoScore,
          manualScore: totals.manualScore,
          totalScore: totals.totalScore,
          maxScore: totals.maxScore,
          percentage: totals.percentage,
          gradingStatus: totals.gradingStatus,
          answers: {
            create: gradedRows.map((row) => ({
              questionId: row.question.id,
              questionSnapshot: {
                prompt: row.question.prompt,
                type: row.question.type,
                imageUrl: row.question.imageUrl,
                options: row.question.options,
                correctAnswers: row.question.correctAnswers,
                explanation: row.question.explanation,
                sectionOrder: row.question.section.order,
                questionOrder: row.question.order,
              } as unknown as Prisma.InputJsonValue,
              selectedOptions: row.selectedOptions,
              textAnswer: row.textAnswer,
              isCorrect: row.outcome.isCorrect,
              pointsAwarded: row.outcome.pointsAwarded,
              maxPoints: row.outcome.maxPoints,
              isManuallyGraded: false,
            })),
          },
        },
        include: {
          answers: true,
        },
      });

      return { limitExceeded: false as const, attempt, gradedRows };
    });

    if (result.limitExceeded) {
      return apiError(
        "لقد استنفدت الحد الأقصى لعدد المحاولات المسموح بها في هذا الاختبار",
        409,
      );
    }

    const { attempt, gradedRows } = result;
    const questionById = new Map(
      gradedRows.map((row) => [row.question.id, row.question]),
    );

    const dto = projectPublicAttemptResult({
      quiz,
      attempt: {
        ...attempt,
        answers: attempt.answers.map((ans) => ({
          ...ans,
          question: ans.questionId
            ? (questionById.get(ans.questionId) ?? null)
            : null,
        })),
      },
    });

    return apiSuccess(dto, 201);
  } catch (error) {
    console.error("Error submitting quiz attempt:", error);
    return apiError("حدث خطأ أثناء تسليم الاختبار", 500);
  }
}
