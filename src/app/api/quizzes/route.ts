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

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const createQuizSchema = z
  .object({
    title: z.string().min(1, "العنوان مطلوب"),
    description: z.string().optional().nullable(),
    mode: z.enum(["NATIVE", "GOOGLE_FORM"]).default("NATIVE"),
    googleFormUrl: z.string().optional().nullable(),
    lessonId: z.string().min(1).optional().nullable(),
    unitId: z.string().optional().nullable(),
    gradeId: z.string().optional().nullable(),
    categoryType: z.enum(["LESSON", "UNIT_EXERCISE", "EXAM", "OTHER"], {
      message: "نوع الفئة غير صالح",
    }),
    customTitle: z.string().optional().nullable(),
    order: z.number().int().min(0).default(0),
    duration: z.number().int().min(1).optional().nullable(),
    resultVisibility: z
      .enum([
        "IMMEDIATE_WITH_ANSWERS",
        "IMMEDIATE_SCORE_ONLY",
        "AFTER_MANUAL_RELEASE",
      ])
      .optional(),
    maxAttempts: z.number().int().min(0).default(1),
    shuffleQuestions: z.boolean().default(false),
    shuffleOptions: z.boolean().default(false),
    publishAt: z.string().datetime().optional().nullable(),
    status: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED"]).optional(),
    isVisible: z.boolean().default(true),
    sections: z.array(sectionSchema).optional().default([]),
  })
  .refine((data) => data.lessonId || data.unitId || data.gradeId, {
    message: "يجب تحديد المرحلة أو الوحدة أو الدرس",
    path: ["lessonId"],
  })
  .refine(
    (data) => {
      if (data.mode === "GOOGLE_FORM") {
        if (!data.googleFormUrl) return false;
        return isHttpUrl(data.googleFormUrl);
      }
      return true;
    },
    {
      message: "يجب إدخال رابط Google Form صالح",
      path: ["googleFormUrl"],
    },
  );

export async function GET(request: Request) {
  try {
    const session = await getAuthSession();
    const isAdmin = !!session?.user?.id;

    const { searchParams } = new URL(request.url);
    const lessonId = searchParams.get("lessonId");
    const unitId = searchParams.get("unitId");
    const gradeId = searchParams.get("gradeId");
    const categoryType = searchParams.get("categoryType");

    const where: Prisma.QuizWhereInput = {
      ...(categoryType && {
        categoryType: categoryType as Prisma.EnumCategoryTypeFilter<"Quiz">,
      }),
      ...(!isAdmin && {
        isVisible: true,
        status: "PUBLISHED",
      }),
    };

    if (lessonId) {
      where.lessonId = lessonId;
    } else if (unitId) {
      where.OR = [{ unitId }, { lesson: { unitId } }];
    } else if (gradeId) {
      where.OR = [
        { gradeId },
        { unit: { gradeId } },
        { lesson: { unit: { gradeId } } },
      ];
    }

    const quizzes = await db.quiz.findMany({
      where,
      orderBy: isAdmin ? { createdAt: "desc" } : { order: "asc" },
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
        _count: {
          select: {
            questions: true,
            attempts: true,
          },
        },
      },
    });

    if (!isAdmin) {
      return apiSuccess(quizzes);
    }

    const pendingCounts = await db.quizAttempt.groupBy({
      by: ["quizId"],
      where: {
        gradingStatus: "PENDING_REVIEW",
      },
      _count: {
        _all: true,
      },
    });

    const pendingMap = new Map(
      pendingCounts.map((item) => [item.quizId, item._count._all]),
    );

    const enriched = quizzes.map((q) => ({
      ...q,
      pendingReviewCount: pendingMap.get(q.id) ?? 0,
    }));

    return apiSuccess(enriched);
  } catch (error) {
    console.error("Error fetching quizzes:", error);
    return apiError("حدث خطأ أثناء جلب الاختبارات", 500);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return unauthorizedResponse();
    }

    const body = await request.json();
    const parsed = createQuizSchema.safeParse(body);
    if (!parsed.success) {
      return apiValidationError(parsed.error.issues);
    }

    const data = parsed.data;

    let unitId = data.unitId || null;
    let gradeId = data.gradeId || null;

    if (data.lessonId) {
      const lesson = await db.lesson.findUnique({
        where: { id: data.lessonId },
        include: { unit: true },
      });
      if (lesson) {
        unitId = lesson.unitId;
        gradeId = lesson.unit.gradeId;
      }
    } else if (unitId) {
      const unit = await db.unit.findUnique({ where: { id: unitId } });
      if (unit) {
        gradeId = unit.gradeId;
      }
    }

    const publishAtUTC = data.publishAt ? toUTC(data.publishAt) : null;
    const autoStatus = calculateStatus(publishAtUTC, data.status);
    const defaultVisibility =
      data.categoryType === "EXAM"
        ? "IMMEDIATE_SCORE_ONLY"
        : "IMMEDIATE_WITH_ANSWERS";

    const totalPoints =
      data.mode === "NATIVE"
        ? data.sections.reduce(
            (sum, sec) =>
              sum +
              sec.questions.reduce((qSum, q) => qSum + (q.points || 0), 0),
            0,
          )
        : 0;

    const quiz = await db.$transaction(async (tx) => {
      const createdQuiz = await tx.quiz.create({
        data: {
          title: data.title,
          description: data.description ?? null,
          mode: data.mode,
          googleFormUrl:
            data.mode === "GOOGLE_FORM" ? (data.googleFormUrl ?? null) : null,
          lessonId: data.lessonId || null,
          unitId,
          gradeId,
          categoryType: data.categoryType,
          customTitle: data.customTitle ?? null,
          order: data.order,
          duration: data.duration ?? null,
          resultVisibility: data.resultVisibility ?? defaultVisibility,
          maxAttempts: data.maxAttempts,
          shuffleQuestions: data.shuffleQuestions,
          shuffleOptions: data.shuffleOptions,
          totalPoints,
          publishAt: publishAtUTC,
          status: data.status || autoStatus,
          isVisible: data.isVisible,
        },
      });

      if (data.mode === "NATIVE" && data.sections.length > 0) {
        for (let sIdx = 0; sIdx < data.sections.length; sIdx++) {
          const sec = data.sections[sIdx];
          const createdSection = await tx.quizSection.create({
            data: {
              quizId: createdQuiz.id,
              title: sec.title || null,
              description: sec.description || null,
              passageText: sec.passageText || null,
              passageImage: sec.passageImage || null,
              needsImage: sec.needsImage,
              imageHint: sec.imageHint || null,
              order: sIdx,
            },
          });

          if (sec.questions.length > 0) {
            await tx.quizQuestion.createMany({
              data: sec.questions.map((q, qIdx) => ({
                quizId: createdQuiz.id,
                sectionId: createdSection.id,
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
              })),
            });
          }
        }
      }

      return tx.quiz.findUniqueOrThrow({
        where: { id: createdQuiz.id },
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
    });

    const activityAction = quiz.publishAt ? "SCHEDULE" : "CREATE";
    await logActivity({
      action: activityAction,
      entityType: "quiz",
      entityId: quiz.id,
      entityName: quiz.title,
      userId: session.user.id,
      metadata: quiz.publishAt
        ? { publishAt: formatEgyptDate(quiz.publishAt) }
        : undefined,
    });

    return apiSuccess(quiz, 201);
  } catch (error) {
    console.error("Error creating quiz:", error);
    return apiError("حدث خطأ أثناء إنشاء الاختبار", 500);
  }
}
