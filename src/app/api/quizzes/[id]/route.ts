import { logActivity } from "@/lib/activity";
import {
  apiError,
  apiSuccess,
  apiValidationError,
  getAuthSession,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { calculateStatus, formatEgyptDate, toUTC } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { z } from "zod";

const optionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1, "نص الاختيار مطلوب"),
  imageUrl: z.string().optional().nullable(),
});

const questionSchema = z.object({
  id: z.string().optional(),
  type: z.enum(["SINGLE_CHOICE", "MULTIPLE_CHOICE", "SHORT_ANSWER", "ESSAY"]),
  prompt: z.string().min(1, "نص السؤال مطلوب"),
  imageUrl: z.string().optional().nullable(),
  needsImage: z.boolean().optional().default(false),
  imageHint: z.string().optional().nullable(),
  points: z.number().min(0).default(1),
  options: z.array(optionSchema).optional().default([]),
  correctAnswers: z.array(z.string()).optional().default([]),
  explanation: z.string().optional().nullable(),
  isRequired: z.boolean().optional().default(true),
  order: z.number().int().min(0).default(0),
});

const sectionSchema = z.object({
  id: z.string().optional(),
  title: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  passageText: z.string().optional().nullable(),
  passageImage: z.string().optional().nullable(),
  needsImage: z.boolean().optional().default(false),
  imageHint: z.string().optional().nullable(),
  order: z.number().int().min(0).default(0),
  questions: z.array(questionSchema).default([]),
});

const updateQuizSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  mode: z.enum(["NATIVE", "GOOGLE_FORM"]).optional(),
  googleFormUrl: z.string().optional().nullable(),
  lessonId: z.string().optional().nullable(),
  unitId: z.string().optional().nullable(),
  gradeId: z.string().optional().nullable(),
  categoryType: z.enum(["LESSON", "UNIT_EXERCISE", "EXAM", "OTHER"]).optional(),
  customTitle: z.string().optional().nullable(),
  order: z.number().int().min(0).optional(),
  duration: z.number().int().min(1).optional().nullable(),
  resultVisibility: z
    .enum([
      "IMMEDIATE_WITH_ANSWERS",
      "IMMEDIATE_SCORE_ONLY",
      "AFTER_MANUAL_RELEASE",
    ])
    .optional(),
  maxAttempts: z.number().int().min(0).optional(),
  shuffleQuestions: z.boolean().optional(),
  shuffleOptions: z.boolean().optional(),
  publishAt: z.string().datetime().optional().nullable(),
  status: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED"]).optional(),
  isVisible: z.boolean().optional(),
  sections: z.array(sectionSchema).optional(),
});

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort();
  const sortedB = [...b].sort();
  return sortedA.every((val, i) => val === sortedB[i]);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const session = await getAuthSession();
    const isAdmin = !!session?.user?.id;

    const quiz = await db.quiz.findUnique({
      where: { id },
      include: {
        lesson: {
          include: {
            unit: {
              include: {
                grade: true,
              },
            },
          },
        },
        unit: {
          include: {
            grade: true,
          },
        },
        grade: true,
        sections: {
          orderBy: { order: "asc" },
          include: {
            questions: {
              orderBy: { order: "asc" },
            },
          },
        },
        _count: {
          select: {
            questions: true,
            attempts: true,
          },
        },
      },
    });

    if (!quiz) {
      return apiError("الاختبار غير موجود", 404);
    }

    if (!isAdmin && (!quiz.isVisible || quiz.status !== "PUBLISHED")) {
      return apiError("الاختبار غير متاح حالياً", 404);
    }

    if (isAdmin) {
      const adminSections = quiz.sections.map((sec) => ({
        ...sec,
        questions: sec.questions.map((q) => ({
          ...q,
          maxSelections:
            q.type === "MULTIPLE_CHOICE"
              ? Math.max(1, q.correctAnswers.length)
              : 1,
        })),
      }));
      return apiSuccess({
        ...quiz,
        sections: adminSections,
      });
    }

    // SECURITY: Strip answer keys and explanations for non-admin callers
    const sanitizedSections = quiz.sections.map((sec) => ({
      ...sec,
      questions: sec.questions.map((q) => ({
        id: q.id,
        sectionId: q.sectionId,
        type: q.type,
        prompt: q.prompt,
        imageUrl: q.imageUrl,
        points: q.points,
        options: q.options,
        isRequired: q.isRequired,
        order: q.order,
        maxSelections:
          q.type === "MULTIPLE_CHOICE"
            ? Math.max(1, q.correctAnswers.length)
            : 1,
      })),
    }));

    return apiSuccess({
      ...quiz,
      sections: sanitizedSections,
    });
  } catch (error) {
    console.error("Error fetching quiz:", error);
    return apiError("حدث خطأ أثناء جلب الاختبار", 500);
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return unauthorizedResponse();
    }

    const body = await request.json();
    const parsed = updateQuizSchema.safeParse(body);
    if (!parsed.success) {
      return apiValidationError(parsed.error.issues);
    }

    const validatedData = parsed.data;
    const oldQuiz = await db.quiz.findUnique({
      where: { id },
      include: {
        questions: true,
        _count: { select: { attempts: true } },
      },
    });

    if (!oldQuiz) {
      return apiError("الاختبار غير موجود", 404);
    }

    const effectiveMode = validatedData.mode ?? oldQuiz.mode;
    const effectiveUrl =
      validatedData.googleFormUrl !== undefined
        ? validatedData.googleFormUrl
        : oldQuiz.googleFormUrl;
    if (
      effectiveMode === "GOOGLE_FORM" &&
      (!effectiveUrl || !isHttpUrl(effectiveUrl))
    ) {
      return apiError("يجب إدخال رابط Google Form صالح", 400);
    }

    let unitId = validatedData.unitId;
    let gradeId = validatedData.gradeId;

    if (validatedData.lessonId !== undefined) {
      if (validatedData.lessonId) {
        const lesson = await db.lesson.findUnique({
          where: { id: validatedData.lessonId },
          include: { unit: true },
        });
        if (lesson) {
          unitId = lesson.unitId;
          gradeId = lesson.unit.gradeId;
        }
      } else {
        unitId =
          validatedData.unitId !== undefined
            ? validatedData.unitId
            : oldQuiz.unitId;
        gradeId =
          validatedData.gradeId !== undefined
            ? validatedData.gradeId
            : oldQuiz.gradeId;
      }
    } else if (unitId) {
      const unit = await db.unit.findUnique({ where: { id: unitId } });
      if (unit) {
        gradeId = unit.gradeId;
      }
    }

    const publishAtUTC =
      validatedData.publishAt !== undefined
        ? validatedData.publishAt
          ? toUTC(validatedData.publishAt)
          : null
        : undefined;

    let newStatus = validatedData.status;
    let activityAction: "UPDATE" | "RESCHEDULE" = "UPDATE";

    if (publishAtUTC !== undefined && oldQuiz.status === "PUBLISHED") {
      const oldPublishAt = oldQuiz.publishAt?.toISOString();
      const newPublishAt = publishAtUTC?.toISOString();
      if (oldPublishAt !== newPublishAt) {
        newStatus = "SCHEDULED";
        activityAction = "RESCHEDULE";
      }
    }

    if (!newStatus && publishAtUTC !== undefined) {
      newStatus = calculateStatus(publishAtUTC);
    }

    let needsRegrade = false;
    const oldQuestionMap = new Map(oldQuiz.questions.map((q) => [q.id, q]));

    const computedTotalPoints =
      validatedData.sections !== undefined
        ? validatedData.sections.reduce(
            (sum, sec) =>
              sum +
              sec.questions.reduce((qSum, q) => qSum + (q.points || 0), 0),
            0,
          )
        : undefined;

    const { sections: sectionsPayload, ...scalarFields } = validatedData;

    const quiz = await db.$transaction(
      async (tx) => {
        await tx.quiz.update({
          where: { id },
          data: {
            ...scalarFields,
            ...(unitId !== undefined && { unitId }),
            ...(gradeId !== undefined && { gradeId }),
            ...(publishAtUTC !== undefined && { publishAt: publishAtUTC }),
            ...(newStatus && { status: newStatus }),
            ...(computedTotalPoints !== undefined && {
              totalPoints: computedTotalPoints,
            }),
          },
        });

        if (sectionsPayload !== undefined) {
          const existingSections = await tx.quizSection.findMany({
            where: { quizId: id },
            select: { id: true },
          });
          const incomingSectionIds = new Set(
            sectionsPayload.map((s) => s.id).filter(Boolean) as string[],
          );
          const sectionsToDelete = existingSections
            .map((s) => s.id)
            .filter((secId) => !incomingSectionIds.has(secId));

          const incomingQuestionIds = new Set(
            sectionsPayload
              .flatMap((s) => s.questions.map((q) => q.id))
              .filter(Boolean) as string[],
          );
          const questionsToDelete = oldQuiz.questions
            .map((q) => q.id)
            .filter((qId) => !incomingQuestionIds.has(qId));

          for (let sIdx = 0; sIdx < sectionsPayload.length; sIdx++) {
            const sec = sectionsPayload[sIdx];
            let targetSectionId = sec.id;

            const existingSectionExists =
              targetSectionId &&
              existingSections.some((s) => s.id === targetSectionId);

            if (existingSectionExists && targetSectionId) {
              await tx.quizSection.update({
                where: { id: targetSectionId },
                data: {
                  title: sec.title || null,
                  description: sec.description || null,
                  passageText: sec.passageText || null,
                  passageImage: sec.passageImage || null,
                  needsImage: sec.needsImage,
                  imageHint: sec.imageHint || null,
                  order: sIdx,
                },
              });
            } else {
              const createdSec = await tx.quizSection.create({
                data: {
                  quizId: id,
                  title: sec.title || null,
                  description: sec.description || null,
                  passageText: sec.passageText || null,
                  passageImage: sec.passageImage || null,
                  needsImage: sec.needsImage,
                  imageHint: sec.imageHint || null,
                  order: sIdx,
                },
              });
              targetSectionId = createdSec.id;
            }

            for (let qIdx = 0; qIdx < sec.questions.length; qIdx++) {
              const q = sec.questions[qIdx];
              const prevQ = q.id ? oldQuestionMap.get(q.id) : undefined;

              if (prevQ) {
                if (
                  oldQuiz._count.attempts > 0 &&
                  (prevQ.points !== q.points ||
                    prevQ.type !== q.type ||
                    !arraysEqual(prevQ.correctAnswers, q.correctAnswers))
                ) {
                  needsRegrade = true;
                }

                await tx.quizQuestion.update({
                  where: { id: prevQ.id },
                  data: {
                    sectionId: targetSectionId!,
                    type: q.type,
                    prompt: q.prompt,
                    imageUrl: q.imageUrl || null,
                    needsImage: q.needsImage,
                    imageHint: q.imageHint || null,
                    points: q.points,
                    options: q.options as unknown as Prisma.InputJsonValue,
                    correctAnswers: q.correctAnswers,
                    explanation: q.explanation || null,
                    isRequired: q.isRequired,
                    order: qIdx,
                  },
                });
              } else {
                await tx.quizQuestion.create({
                  data: {
                    quizId: id,
                    sectionId: targetSectionId!,
                    type: q.type,
                    prompt: q.prompt,
                    imageUrl: q.imageUrl || null,
                    needsImage: q.needsImage,
                    imageHint: q.imageHint || null,
                    points: q.points,
                    options: q.options as unknown as Prisma.InputJsonValue,
                    correctAnswers: q.correctAnswers,
                    explanation: q.explanation || null,
                    isRequired: q.isRequired,
                    order: qIdx,
                  },
                });
              }
            }
          }

          if (questionsToDelete.length > 0) {
            await tx.quizQuestion.deleteMany({
              where: { id: { in: questionsToDelete }, quizId: id },
            });
          }

          if (sectionsToDelete.length > 0) {
            await tx.quizSection.deleteMany({
              where: { id: { in: sectionsToDelete }, quizId: id },
            });
          }
        }

        return tx.quiz.findUniqueOrThrow({
          where: { id },
          include: {
            lesson: {
              include: { unit: { include: { grade: true } } },
            },
            unit: { include: { grade: true } },
            grade: true,
            sections: {
              orderBy: { order: "asc" },
              include: { questions: { orderBy: { order: "asc" } } },
            },
            _count: { select: { questions: true, attempts: true } },
          },
        });
      },
      { timeout: 20000 },
    );

    if (
      validatedData.title ||
      validatedData.googleFormUrl ||
      validatedData.publishAt !== undefined ||
      sectionsPayload !== undefined
    ) {
      await logActivity({
        action: activityAction,
        entityType: "quiz",
        entityId: quiz.id,
        entityName: quiz.title,
        userId: session.user.id,
        metadata:
          activityAction === "RESCHEDULE" && quiz.publishAt
            ? { publishAt: formatEgyptDate(quiz.publishAt) }
            : undefined,
      });
    }

    return apiSuccess({ ...quiz, needsRegrade });
  } catch (error) {
    console.error("Error updating quiz:", error);
    return apiError("حدث خطأ أثناء تحديث الاختبار", 500);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return unauthorizedResponse();
    }

    const quiz = await db.quiz.findUnique({ where: { id } });
    if (!quiz) {
      return apiError("الاختبار غير موجود", 404);
    }

    await db.quiz.delete({ where: { id } });

    await logActivity({
      action: "DELETE",
      entityType: "quiz",
      entityId: id,
      entityName: quiz.title,
      userId: session.user.id,
    });

    return apiSuccess({ success: true });
  } catch (error) {
    console.error("Error deleting quiz:", error);
    return apiError("حدث خطأ أثناء حذف الاختبار", 500);
  }
}
