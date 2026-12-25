import { logActivity } from "@/lib/activity";
import {
  apiError,
  apiSuccess,
  apiValidationError,
  getAuthSession,
  isAdminSession,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
  withAdminGuard,
} from "@/lib/apiResponse";
import {
  buildCurriculumFilter,
  resolveCreatePublishState,
  resolveCurriculumPlacement,
} from "@/lib/contentPublishing";
import { formatEgyptDate } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import {
  invalidateQuizPublicCache,
  PRIVATE_NO_STORE_HEADERS,
} from "@/lib/publicQuizCache";
import {
  calculateQuizTotalPoints,
  createQuizSchema,
  getDefaultResultVisibility,
  sanitizeQuizSectionsPayload,
  validateQuizSectionsSemantics,
} from "@/lib/quizAuthoring";
import type { Prisma } from "@prisma/client";

export async function GET(request: Request) {
  try {
    const session = await getAuthSession();
    const isAdmin = isAdminSession(session);

    const { searchParams } = new URL(request.url);
    const lessonId = searchParams.get("lessonId");
    const unitId = searchParams.get("unitId");
    const gradeId = searchParams.get("gradeId");
    const categoryType = searchParams.get("categoryType");

    const where = buildCurriculumFilter({
      lessonId,
      unitId,
      gradeId,
      categoryType,
      isAdmin,
    }) as Prisma.QuizWhereInput;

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
      return apiSuccess(quizzes, 200, PRIVATE_NO_STORE_HEADERS);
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

    return apiSuccess(enriched, 200, PRIVATE_NO_STORE_HEADERS);
  } catch (error) {
    console.error("Error fetching quizzes:", error);
    return apiError("حدث خطأ أثناء جلب الاختبارات", 500);
  }
}

export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.adminPayload,
    );
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = createQuizSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return apiValidationError(parsed.error.issues);
    }

    const data = parsed.data;
    const sanitizedSections =
      data.mode === "NATIVE"
        ? sanitizeQuizSectionsPayload(data.sections)
        : [];

    const placement = await resolveCurriculumPlacement({
      lessonId: data.lessonId,
      unitId: data.unitId,
      gradeId: data.gradeId,
    });

    const publish = resolveCreatePublishState({
      status: data.status,
      publishAt: data.publishAt,
    });

    if (data.mode === "NATIVE") {
      const semantic = validateQuizSectionsSemantics(sanitizedSections, {
        strict: publish.status !== "DRAFT",
      });
      if (!semantic.valid) {
        return apiError(semantic.errors[0], 400);
      }
    }

    const defaultVisibility = getDefaultResultVisibility(data.categoryType);

    const totalPoints =
      data.mode === "NATIVE" ? calculateQuizTotalPoints(sanitizedSections) : 0;

    const quiz = await db.$transaction(async (tx) => {
      const createdQuiz = await tx.quiz.create({
        data: {
          title: data.title,
          description: data.description ?? null,
          mode: data.mode,
          googleFormUrl:
            data.mode === "GOOGLE_FORM" ? (data.googleFormUrl ?? null) : null,
          lessonId: placement.lessonId,
          unitId: placement.unitId,
          gradeId: placement.gradeId,
          categoryType: data.categoryType,
          customTitle: data.customTitle ?? null,
          order: data.order,
          duration: data.duration ?? null,
          resultVisibility: data.resultVisibility ?? defaultVisibility,
          maxAttempts: data.maxAttempts,
          shuffleQuestions: data.shuffleQuestions,
          shuffleOptions: data.shuffleOptions,
          totalPoints,
          publishAt: publish.publishAt,
          status: publish.status,
          isVisible: data.isVisible,
        },
      });

      if (data.mode === "NATIVE" && sanitizedSections.length > 0) {
        for (let sIdx = 0; sIdx < sanitizedSections.length; sIdx++) {
          const sec = sanitizedSections[sIdx];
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

    invalidateQuizPublicCache(quiz.id);

    await logActivity({
      action: publish.activityAction,
      entityType: "quiz",
      entityId: quiz.id,
      entityName: quiz.title,
      userId: session.user.id,
      metadata: quiz.publishAt
        ? { publishAt: formatEgyptDate(quiz.publishAt) }
        : undefined,
    });

    return apiSuccess(quiz, 201, PRIVATE_NO_STORE_HEADERS);
  },
  { errorMessage: "حدث خطأ أثناء إنشاء الاختبار" },
);
