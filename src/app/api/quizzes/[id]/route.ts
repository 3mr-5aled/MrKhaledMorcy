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
  resolveCurriculumPlacement,
  resolveUpdatePublishState,
} from "@/lib/contentPublishing";
import { formatEgyptDate } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import { deleteMediaAsset } from "@/lib/mediaLifecycle";
import {
  invalidateQuizPublicCache,
  PRIVATE_NO_STORE_HEADERS,
} from "@/lib/publicQuizCache";
import {
  calculateQuizTotalPoints,
  isSafeGoogleFormUrl,
  sanitizeQuizSectionsPayload,
  syncQuizSectionsGraph,
  updateQuizSchema,
  validateExistingQuizForPublish,
  validateQuizSectionsSemantics,
  type QuizGraphTx,
} from "@/lib/quizAuthoring";
import { sanitizeQuizForCaller } from "@/lib/quizEvaluation";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const session = await getAuthSession();
    const isAdmin = isAdminSession(session);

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

    return apiSuccess(
      sanitizeQuizForCaller(quiz, isAdmin),
      200,
      PRIVATE_NO_STORE_HEADERS,
    );
  } catch (error) {
    console.error("Error fetching quiz:", error);
    return apiError("حدث خطأ أثناء جلب الاختبار", 500);
  }
}

export const PUT = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (request, { params }, session) => {
    const { id } = await params;

    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.adminPayload,
    );
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = updateQuizSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return apiValidationError(parsed.error.issues);
    }

    const validatedData = parsed.data;
    const sanitizedSectionsPayload =
      validatedData.sections !== undefined
        ? sanitizeQuizSectionsPayload(validatedData.sections)
        : undefined;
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
      (!effectiveUrl || !isSafeGoogleFormUrl(effectiveUrl))
    ) {
      return apiError(
        "يجب إدخال رابط Google Form صالح (https://docs.google.com/forms/...)",
        400,
      );
    }

    const placement = await resolveCurriculumPlacement(
      {
        lessonId: validatedData.lessonId,
        unitId: validatedData.unitId,
        gradeId: validatedData.gradeId,
      },
      {
        lessonId: oldQuiz.lessonId,
        unitId: oldQuiz.unitId,
        gradeId: oldQuiz.gradeId,
      },
    );

    const publish = resolveUpdatePublishState({
      current: { status: oldQuiz.status, publishAt: oldQuiz.publishAt },
      next: {
        status: validatedData.status,
        publishAt: validatedData.publishAt,
      },
    });

    if (effectiveMode === "NATIVE") {
      if (sanitizedSectionsPayload !== undefined) {
        const semantic = validateQuizSectionsSemantics(
          sanitizedSectionsPayload,
          {
            strict: publish.status !== "DRAFT",
          },
        );
        if (!semantic.valid) {
          return apiError(semantic.errors[0], 400);
        }
      } else if (publish.status !== "DRAFT") {
        const semantic = validateExistingQuizForPublish(oldQuiz.questions);
        if (!semantic.valid) {
          return apiError(semantic.errors[0], 400);
        }
      }
    }

    let needsRegrade = false;

    const computedTotalPoints =
      sanitizedSectionsPayload !== undefined
        ? calculateQuizTotalPoints(sanitizedSectionsPayload)
        : undefined;

    const { sections: _rawSections, ...scalarFields } = validatedData;
    void _rawSections;

    const quiz = await db.$transaction(
      async (tx) => {
        await tx.quiz.update({
          where: { id },
          data: {
            ...scalarFields,
            lessonId: placement.lessonId,
            unitId: placement.unitId,
            gradeId: placement.gradeId,
            publishAt: publish.publishAt,
            status: publish.status,
            ...(computedTotalPoints !== undefined && {
              totalPoints: computedTotalPoints,
            }),
          },
        });

        if (sanitizedSectionsPayload !== undefined) {
          const syncResult = await syncQuizSectionsGraph(
            tx as unknown as QuizGraphTx,
            id,
            oldQuiz,
            sanitizedSectionsPayload,
          );
          needsRegrade = syncResult.needsRegrade;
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

    invalidateQuizPublicCache(id);

    if (
      validatedData.title ||
      validatedData.googleFormUrl ||
      validatedData.publishAt !== undefined ||
      validatedData.status !== undefined ||
      sanitizedSectionsPayload !== undefined
    ) {
      await logActivity({
        action: publish.activityAction,
        entityType: "quiz",
        entityId: quiz.id,
        entityName: quiz.title,
        userId: session.user.id,
        metadata:
          publish.activityAction === "RESCHEDULE" && quiz.publishAt
            ? { publishAt: formatEgyptDate(quiz.publishAt) }
            : undefined,
      });
    }

    return apiSuccess(
      { ...quiz, needsRegrade },
      200,
      PRIVATE_NO_STORE_HEADERS,
    );
  },
  { errorMessage: "حدث خطأ أثناء تحديث الاختبار" },
);

export const DELETE = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }, session) => {
    const { id } = await params;

    const quiz = await db.quiz.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        sections: { select: { passageImage: true } },
        questions: { select: { imageUrl: true, options: true } },
      },
    });
    if (!quiz) {
      return apiError("الاختبار غير موجود", 404);
    }

    const mediaPaths = new Set<string>();
    for (const sec of quiz.sections) {
      if (sec.passageImage) mediaPaths.add(sec.passageImage);
    }
    for (const q of quiz.questions) {
      if (q.imageUrl) mediaPaths.add(q.imageUrl);
      if (Array.isArray(q.options)) {
        for (const opt of q.options as Array<{ imageUrl?: string | null }>) {
          if (opt?.imageUrl) mediaPaths.add(opt.imageUrl);
        }
      }
    }

    await db.quiz.delete({ where: { id } });
    invalidateQuizPublicCache(id);

    // Best-effort post-commit cleanup of quiz media assets
    if (mediaPaths.size > 0) {
      for (const mediaPath of mediaPaths) {
        try {
          await deleteMediaAsset(mediaPath, {
            userId: session.user.id,
            changeReason: "Quiz deleted",
          });
        } catch (cleanupError) {
          console.error(
            `Post-delete quiz media cleanup error (${mediaPath}):`,
            cleanupError,
          );
        }
      }
    }

    await logActivity({
      action: "DELETE",
      entityType: "quiz",
      entityId: id,
      entityName: quiz.title,
      userId: session.user.id,
    });

    return apiSuccess({ success: true });
  },
  { errorMessage: "حدث خطأ أثناء حذف الاختبار" },
);
