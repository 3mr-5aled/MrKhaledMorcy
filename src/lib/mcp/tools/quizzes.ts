import { logActivity } from "@/lib/activity";
import {
  buildCurriculumFilter,
  resolveCurriculumPlacement,
  resolveUpdatePublishState,
} from "@/lib/contentPublishing";
import { formatEgyptDate } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import type { McpActor } from "@/lib/mcpOAuth";
import {
  adminUrl,
  formatPaginatedResult,
  mapPrismaToolError,
  mcpError,
  mcpJson,
  mcpText,
  parseEgyptOrIsoDate,
} from "@/lib/mcp/helpers";
import { invalidateQuizPublicCache } from "@/lib/publicQuizCache";
import {
  calculateQuizTotalPoints,
  getDefaultResultVisibility,
  isSafeGoogleFormUrl,
  QUIZ_LIMITS,
  sanitizeQuizSectionsPayload,
  syncQuizSectionsGraph,
  validateExistingQuizForPublish,
  validateQuizSectionsSemantics,
  type QuizGraphTx,
  type QuizSectionPayload,
} from "@/lib/quizAuthoring";
import { isSafeMediaPathOrUrl } from "@/lib/urlSafety";
import type { McpServer } from "@modelcontextprotocol/server";
import type { Prisma } from "@prisma/client";
import * as z from "zod/v4";

const mcpOptionSchema = z.strictObject({
  id: z.string().min(1).max(64).describe("Option ID, e.g. 'a', 'b', 'c', 'd'"),
  text: z
    .string()
    .min(1)
    .max(QUIZ_LIMITS.maxOptionTextLength)
    .describe("Plain text option label (no HTML)"),
  imageUrl: z
    .string()
    .max(1_000)
    .refine((val) => !val || isSafeMediaPathOrUrl(val), "Invalid image URL")
    .optional()
    .nullable(),
});

const mcpQuestionSchema = z.strictObject({
  id: z.string().max(64).optional().describe("Existing Question ID when updating"),
  type: z
    .enum(["SINGLE_CHOICE", "MULTIPLE_CHOICE", "SHORT_ANSWER", "ESSAY"])
    .describe("Question type"),
  prompt: z
    .string()
    .min(1)
    .max(QUIZ_LIMITS.maxPromptLength)
    .describe("Question text; may use ONLY <strong>, <em>, <u>, <mark>, <br>"),
  imageUrl: z
    .string()
    .max(1_000)
    .refine((val) => !val || isSafeMediaPathOrUrl(val), "Invalid image URL")
    .optional()
    .nullable(),
  needsImage: z
    .boolean()
    .default(false)
    .describe("Set true if question requires cropping a diagram/figure from the book"),
  imageHint: z
    .string()
    .max(300)
    .optional()
    .nullable()
    .describe("Short Arabic description of the missing figure to upload"),
  points: z.number().min(0).max(1000).default(1).describe("Points (default 1; 2 for Choose TWO)"),
  options: z
    .array(mcpOptionSchema)
    .max(QUIZ_LIMITS.maxOptionsPerQuestion)
    .default([])
    .describe("Options for SINGLE_CHOICE or MULTIPLE_CHOICE"),
  correctAnswers: z
    .array(z.string().max(QUIZ_LIMITS.maxCorrectAnswerLength))
    .max(QUIZ_LIMITS.maxCorrectAnswers)
    .default([])
    .describe("Option IDs (e.g. ['b']) for choice, valid texts for SHORT_ANSWER, [] for ESSAY"),
  explanation: z
    .string()
    .max(QUIZ_LIMITS.maxExplanationLength)
    .optional()
    .nullable()
    .describe("Short Arabic explanation; may use ONLY <strong>, <em>, <u>, <mark>, <br>"),
  isRequired: z.boolean().default(true),
  order: z.number().int().min(0).default(0),
});

const mcpSectionSchema = z.strictObject({
  id: z.string().max(64).optional().describe("Existing Section ID when updating"),
  title: z.string().max(QUIZ_LIMITS.maxTitleLength).optional().nullable(),
  description: z.string().max(QUIZ_LIMITS.maxDescriptionLength).optional().nullable(),
  passageText: z
    .string()
    .max(QUIZ_LIMITS.maxPassageLength)
    .optional()
    .nullable()
    .describe("Shared reading passage or dialogue; may use ONLY <strong>, <em>, <u>, <mark>, <br>"),
  passageImage: z
    .string()
    .max(1_000)
    .refine((val) => !val || isSafeMediaPathOrUrl(val), "Invalid image URL")
    .optional()
    .nullable(),
  needsImage: z.boolean().default(false),
  imageHint: z.string().max(300).optional().nullable(),
  order: z.number().int().min(0).default(0),
  questions: z
    .array(mcpQuestionSchema)
    .max(QUIZ_LIMITS.maxTotalQuestions)
    .default([]),
});

function collectNeedsImageHints(
  sections: Array<{
    title: string | null;
    needsImage: boolean;
    imageHint: string | null;
    questions: Array<{
      prompt: string;
      needsImage: boolean;
      imageHint: string | null;
    }>;
  }>,
): string[] {
  const hints: string[] = [];
  sections.forEach((sec, sIdx) => {
    if (sec.needsImage) {
      hints.push(
        `القسم ${sIdx + 1}${sec.title ? ` (${sec.title})` : ""}: ${sec.imageHint || "صورة مرفقة للقطعة"}`,
      );
    }
    sec.questions.forEach((q, qIdx) => {
      if (q.needsImage) {
        hints.push(
          `القسم ${sIdx + 1} - السؤال ${qIdx + 1}: ${q.imageHint || "صورة مرفقة للسؤال"}`,
        );
      }
    });
  });
  return hints;
}

export function registerQuizTools(server: McpServer, actor: McpActor) {
  server.registerTool(
    "platform_list_quizzes",
    {
      title: "List Quizzes",
      description: `List quizzes with optional filters by grade_id, unit_id, lesson_id, status, or search text.
Returns IDs, placement, status, question count, attempt count, and admin URLs.`,
      inputSchema: z.strictObject({
        grade_id: z.string().max(64).optional(),
        unit_id: z.string().max(64).optional(),
        lesson_id: z.string().max(64).optional(),
        category_type: z
          .enum(["LESSON", "UNIT_EXERCISE", "EXAM", "OTHER"])
          .optional(),
        status: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED"]).optional(),
        search: z.string().max(200).optional(),
        limit: z.number().int().min(1).max(100).default(20),
        offset: z.number().int().min(0).default(0),
        response_format: z.enum(["markdown", "json"]).default("markdown"),
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        const baseWhere = buildCurriculumFilter({
          gradeId: args.grade_id ?? null,
          unitId: args.unit_id ?? null,
          lessonId: args.lesson_id ?? null,
          categoryType: args.category_type ?? null,
          isAdmin: true,
        }) as Prisma.QuizWhereInput;

        const where: Prisma.QuizWhereInput = {
          ...baseWhere,
          ...(args.status ? { status: args.status } : {}),
          ...(args.search?.trim()
            ? {
                title: { contains: args.search.trim(), mode: "insensitive" },
              }
            : {}),
        };

        const [total, quizzes] = await Promise.all([
          db.quiz.count({ where }),
          db.quiz.findMany({
            where,
            orderBy: { createdAt: "desc" },
            skip: args.offset,
            take: args.limit,
            include: {
              grade: { select: { id: true, name: true } },
              unit: { select: { id: true, name: true } },
              lesson: { select: { id: true, name: true } },
              _count: { select: { questions: true, attempts: true } },
            },
          }),
        ]);

        const items = quizzes.map((q) => ({
          id: q.id,
          title: q.title,
          mode: q.mode,
          categoryType: q.categoryType,
          status: q.status,
          isVisible: q.isVisible,
          publishAtEgypt: q.publishAt ? formatEgyptDate(q.publishAt) : null,
          totalPoints: q.totalPoints,
          duration: q.duration,
          questionCount: q._count.questions,
          attemptCount: q._count.attempts,
          placement: {
            grade: q.grade?.name ?? null,
            unit: q.unit?.name ?? null,
            lesson: q.lesson?.name ?? null,
          },
          previewUrl: adminUrl(actor, `/admin/quizzes/${q.id}/preview`),
          editUrl: adminUrl(actor, `/admin/quizzes/${q.id}/edit`),
        }));

        return formatPaginatedResult({
          items,
          total,
          offset: args.offset,
          responseFormat: args.response_format,
          renderMarkdown: (slice, meta) => {
            if (slice.length === 0) {
              return "لا توجد اختبارات مطابقة للبحث.";
            }
            const lines = [
              `# الاختبارات (عرض ${slice.length} من ${meta.total})`,
              "",
            ];
            for (const q of slice) {
              const loc = [q.placement.grade, q.placement.unit, q.placement.lesson]
                .filter(Boolean)
                .join(" ← ");
              lines.push(
                `- **${q.title}** (ID: \`${q.id}\`) | الحالة: \`${q.status}\`${q.isVisible ? "" : " (مخفي)"} | ${q.questionCount} سؤال (${q.totalPoints} درجة) | ${q.attemptCount} محاولة${loc ? ` | ${loc}` : ""}${q.publishAtEgypt ? ` | موعد النشر: ${q.publishAtEgypt}` : ""}`,
              );
            }
            if (meta.hasMore && meta.nextOffset !== undefined) {
              lines.push("", `للمزيد استدعِ الأداة بـ offset=${meta.nextOffset}.`);
            }
            return lines.join("\n");
          },
        });
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر جلب الاختبارات"));
      }
    },
  );

  server.registerTool(
    "platform_get_quiz",
    {
      title: "Get Quiz Details",
      description: `Fetch complete details of a single Quiz including all sections, questions, options, correct answers, explanations, attempt count, and direct admin preview/edit links.`,
      inputSchema: z.strictObject({
        quiz_id: z.string().min(1).max(64).describe("Quiz ID"),
        response_format: z.enum(["markdown", "json"]).default("markdown"),
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ quiz_id, response_format }) => {
      try {
        const quiz = await db.quiz.findUnique({
          where: { id: quiz_id },
          include: {
            grade: { select: { id: true, name: true } },
            unit: { select: { id: true, name: true } },
            lesson: { select: { id: true, name: true } },
            sections: {
              orderBy: { order: "asc" },
              include: { questions: { orderBy: { order: "asc" } } },
            },
            _count: { select: { questions: true, attempts: true } },
          },
        });

        if (!quiz) {
          return mcpError(
            `الاختبار '${quiz_id}' غير موجود. استدعِ platform_list_quizzes لمعرفة المعرفات الصحيحة.`,
          );
        }

        const payload = {
          ...quiz,
          publishAtEgypt: quiz.publishAt ? formatEgyptDate(quiz.publishAt) : null,
          needsImageChecklist: collectNeedsImageHints(quiz.sections),
          previewUrl: adminUrl(actor, `/admin/quizzes/${quiz.id}/preview`),
          editUrl: adminUrl(actor, `/admin/quizzes/${quiz.id}/edit`),
        };

        if (response_format === "json") {
          return mcpJson(payload);
        }

        const lines = [
          `# ${quiz.title} (ID: \`${quiz.id}\`)`,
          `- الحالة: \`${quiz.status}\` | ظاهر: ${quiz.isVisible ? "نعم" : "لا"} | النوع: \`${quiz.mode}\` | الفئة: \`${quiz.categoryType}\``,
          `- عدد الأسئلة: ${quiz._count.questions} | إجمالي الدرجات: ${quiz.totalPoints} | محاولات الطلاب: ${quiz._count.attempts}`,
          `- رابط المعاينة: ${payload.previewUrl}`,
          `- رابط التعديل: ${payload.editUrl}`,
          "",
        ];

        quiz.sections.forEach((sec, sIdx) => {
          lines.push(`## القسم ${sIdx + 1}: ${sec.title || "بدون عنوان"} (ID: \`${sec.id}\`)`);
          if (sec.passageText) {
            lines.push(`> ${sec.passageText.slice(0, 600)}${sec.passageText.length > 600 ? "..." : ""}`);
          }
          sec.questions.forEach((q, qIdx) => {
            lines.push(
              `${qIdx + 1}. [${q.type} | ${q.points}pt | ID: \`${q.id}\`] ${q.prompt}${q.needsImage ? ` *(يحتاج صورة: ${q.imageHint || ""})*` : ""}`,
            );
            if (q.correctAnswers.length > 0) {
              lines.push(`   - الإجابة الصحيحة: \`${q.correctAnswers.join(", ")}\``);
            }
          });
          lines.push("");
        });

        return mcpText(lines.join("\n"));
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر جلب تفاصيل الاختبار"));
      }
    },
  );

  server.registerTool(
    "platform_create_quiz",
    {
      title: "Create Quiz (Draft Only)",
      description: `Create a complete Native Quiz (with sections, passages, questions, options, answer keys, explanations, and needsImage flags) OR a legacy Google Form Quiz in ONE call.

SAFETY RULE: This tool ALWAYS creates the quiz as DRAFT so the teacher can preview it first. To publish or schedule it, call platform_set_quiz_publish_state explicitly afterwards.

Rich-text fields (passageText, prompt, explanation) are automatically sanitized to the allowed 5-tag subset: <strong>, <em>, <u>, <mark>, <br>.
Call platform_get_curriculum_tree first to pick a valid grade_id, unit_id, or lesson_id.`,
      inputSchema: z.strictObject({
        title: z.string().min(1).max(QUIZ_LIMITS.maxTitleLength),
        description: z
          .string()
          .max(QUIZ_LIMITS.maxDescriptionLength)
          .optional()
          .nullable(),
        mode: z.enum(["NATIVE", "GOOGLE_FORM"]).default("NATIVE"),
        google_form_url: z.string().max(1_000).optional().nullable(),
        grade_id: z.string().min(1).max(64).optional().nullable(),
        unit_id: z.string().min(1).max(64).optional().nullable(),
        lesson_id: z.string().min(1).max(64).optional().nullable(),
        category_type: z
          .enum(["LESSON", "UNIT_EXERCISE", "EXAM", "OTHER"])
          .describe("Curriculum category: LESSON, UNIT_EXERCISE, EXAM, or OTHER"),
        custom_title: z.string().max(QUIZ_LIMITS.maxTitleLength).optional().nullable(),
        order: z.number().int().min(0).default(0),
        duration: z
          .number()
          .int()
          .min(1)
          .max(600)
          .optional()
          .nullable()
          .describe("Optional countdown duration in minutes"),
        result_visibility: z
          .enum([
            "IMMEDIATE_WITH_ANSWERS",
            "IMMEDIATE_SCORE_ONLY",
            "AFTER_MANUAL_RELEASE",
          ])
          .optional(),
        max_attempts: z
          .number()
          .int()
          .min(0)
          .max(100)
          .default(1)
          .describe("0 = unlimited"),
        shuffle_questions: z.boolean().default(false),
        shuffle_options: z.boolean().default(false),
        sections: z
          .array(mcpSectionSchema)
          .max(QUIZ_LIMITS.maxSections)
          .default([])
          .describe("Quiz sections and questions (for NATIVE mode)"),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        if (!args.lesson_id && !args.unit_id && !args.grade_id) {
          return mcpError(
            "يجب تحديد grade_id أو unit_id أو lesson_id. استدعِ platform_get_curriculum_tree أولاً.",
          );
        }

        if (args.mode === "GOOGLE_FORM") {
          if (!args.google_form_url || !isSafeGoogleFormUrl(args.google_form_url)) {
            return mcpError(
              "يجب إدخال رابط Google Form صالح يبدأ بـ https://docs.google.com/forms/",
            );
          }
        }

        const totalQuestions = args.sections.reduce(
          (sum, s) => sum + s.questions.length,
          0,
        );
        if (totalQuestions > QUIZ_LIMITS.maxTotalQuestions) {
          return mcpError(
            `الحد الأقصى لإجمالي الأسئلة هو ${QUIZ_LIMITS.maxTotalQuestions} سؤال.`,
          );
        }

        const sanitizedSections: QuizSectionPayload[] =
          args.mode === "NATIVE"
            ? sanitizeQuizSectionsPayload(args.sections as QuizSectionPayload[])
            : [];

        if (args.mode === "NATIVE") {
          const semantic = validateQuizSectionsSemantics(sanitizedSections, {
            strict: false,
          });
          if (!semantic.valid) {
            return mcpError(semantic.errors.join("\n"));
          }
        }

        const placement = await resolveCurriculumPlacement({
          lessonId: args.lesson_id ?? null,
          unitId: args.unit_id ?? null,
          gradeId: args.grade_id ?? null,
        });

        const totalPoints =
          args.mode === "NATIVE" ? calculateQuizTotalPoints(sanitizedSections) : 0;

        const quiz = await db.$transaction(
          async (tx) => {
            const createdQuiz = await tx.quiz.create({
              data: {
                title: args.title.trim(),
                description: args.description ?? null,
                mode: args.mode,
                googleFormUrl:
                  args.mode === "GOOGLE_FORM" ? (args.google_form_url ?? null) : null,
                lessonId: placement.lessonId,
                unitId: placement.unitId,
                gradeId: placement.gradeId,
                categoryType: args.category_type,
                customTitle: args.custom_title ?? null,
                order: args.order,
                duration: args.duration ?? null,
                resultVisibility:
                  args.result_visibility ??
                  getDefaultResultVisibility(args.category_type),
                maxAttempts: args.max_attempts,
                shuffleQuestions: args.shuffle_questions,
                shuffleOptions: args.shuffle_options,
                totalPoints,
                // Safety guardrail: ALWAYS start as DRAFT via MCP
                status: "DRAFT",
                publishAt: null,
                isVisible: true,
              },
            });

            if (args.mode === "NATIVE" && sanitizedSections.length > 0) {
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
                sections: {
                  orderBy: { order: "asc" },
                  include: { questions: { orderBy: { order: "asc" } } },
                },
                _count: { select: { questions: true } },
              },
            });
          },
          { timeout: 20_000 },
        );

        invalidateQuizPublicCache(quiz.id);

        await logActivity({
          action: "CREATE",
          entityType: "quiz",
          entityId: quiz.id,
          entityName: quiz.title,
          userId: actor.userId,
        });

        const needsImageHints = collectNeedsImageHints(quiz.sections);
        const previewUrl = adminUrl(actor, `/admin/quizzes/${quiz.id}/preview`);
        const editUrl = adminUrl(actor, `/admin/quizzes/${quiz.id}/edit`);

        const mdLines = [
          `تم إنشاء الاختبار كـ **مسودة (DRAFT)** بنجاح:`,
          `- العنوان: **${quiz.title}** (ID: \`${quiz.id}\`)`,
          `- عدد الأسئلة: ${quiz._count.questions} | إجمالي الدرجات: ${quiz.totalPoints}`,
          `- رابط المعاينة: ${previewUrl}`,
          `- رابط التعديل: ${editUrl}`,
        ];
        if (needsImageHints.length > 0) {
          mdLines.push("", "**صور مطلوبة للرفع من لوحة التحكم (`needsImage`):**");
          for (const hint of needsImageHints) {
            mdLines.push(`- ${hint}`);
          }
        }
        mdLines.push(
          "",
          "لنشر الاختبار أو جدولته بعد المراجعة، اطلب النشر صراحةً (سيتم استدعاء `platform_set_quiz_publish_state`).",
        );

        return mcpJson(
          {
            id: quiz.id,
            title: quiz.title,
            status: quiz.status,
            questionCount: quiz._count.questions,
            totalPoints: quiz.totalPoints,
            needsImageChecklist: needsImageHints,
            previewUrl,
            editUrl,
          },
          mdLines.join("\n"),
        );
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر إنشاء الاختبار"));
      }
    },
  );

  server.registerTool(
    "platform_update_quiz",
    {
      title: "Update Quiz",
      description: `Update a Quiz's metadata, curriculum placement, visibility, or sections/questions.

SAFETY GUARDRAIL: If the quiz already has student attempts (attempts > 0), updating 'sections' or answer keys is BLOCKED over MCP so student grades are never silently invalidated; update metadata/visibility only, or edit & regrade in the Admin UI.`,
      inputSchema: z.strictObject({
        quiz_id: z.string().min(1).max(64).describe("Quiz ID to update"),
        title: z.string().min(1).max(QUIZ_LIMITS.maxTitleLength).optional(),
        description: z
          .string()
          .max(QUIZ_LIMITS.maxDescriptionLength)
          .optional()
          .nullable(),
        grade_id: z.string().max(64).optional().nullable(),
        unit_id: z.string().max(64).optional().nullable(),
        lesson_id: z.string().max(64).optional().nullable(),
        category_type: z
          .enum(["LESSON", "UNIT_EXERCISE", "EXAM", "OTHER"])
          .optional(),
        custom_title: z.string().max(QUIZ_LIMITS.maxTitleLength).optional().nullable(),
        order: z.number().int().min(0).optional(),
        duration: z.number().int().min(1).max(600).optional().nullable(),
        result_visibility: z
          .enum([
            "IMMEDIATE_WITH_ANSWERS",
            "IMMEDIATE_SCORE_ONLY",
            "AFTER_MANUAL_RELEASE",
          ])
          .optional(),
        max_attempts: z.number().int().min(0).max(100).optional(),
        shuffle_questions: z.boolean().optional(),
        shuffle_options: z.boolean().optional(),
        is_visible: z.boolean().optional().describe("Set false to hide/archive without deleting"),
        sections: z
          .array(mcpSectionSchema)
          .max(QUIZ_LIMITS.maxSections)
          .optional()
          .describe("Full sections replacement (ONLY allowed when attemptCount === 0)"),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        const oldQuiz = await db.quiz.findUnique({
          where: { id: args.quiz_id },
          include: {
            questions: true,
            _count: { select: { attempts: true } },
          },
        });

        if (!oldQuiz) {
          return mcpError(`الاختبار '${args.quiz_id}' غير موجود.`);
        }

        const editUrl = adminUrl(actor, `/admin/quizzes/${oldQuiz.id}/edit`);

        // Safety guardrail: protect quizzes that already have student attempts
        if (args.sections !== undefined && oldQuiz._count.attempts > 0) {
          return mcpError(
            `لا يمكن تعديل أسئلة أو إجابات الاختبار "${oldQuiz.title}" عبر MCP لأن عليه ${oldQuiz._count.attempts} محاولة مسجلة للطلاب بالفعل (تعديل الأسئلة قد يستلزم إعادة تصحيح الدرجات). يمكنك تعديل العنوان/الوصف/الإخفاء هنا، أو تعديل الأسئلة وإعادة التصحيح بأمان من لوحة التحكم: ${editUrl}`,
          );
        }

        const sanitizedSections =
          args.sections !== undefined
            ? sanitizeQuizSectionsPayload(args.sections as QuizSectionPayload[])
            : undefined;

        if (sanitizedSections !== undefined && oldQuiz.mode === "NATIVE") {
          const totalQuestions = sanitizedSections.reduce(
            (sum, s) => sum + s.questions.length,
            0,
          );
          if (totalQuestions > QUIZ_LIMITS.maxTotalQuestions) {
            return mcpError(
              `الحد الأقصى لإجمالي الأسئلة هو ${QUIZ_LIMITS.maxTotalQuestions} سؤال.`,
            );
          }
          const semantic = validateQuizSectionsSemantics(sanitizedSections, {
            strict: oldQuiz.status !== "DRAFT",
          });
          if (!semantic.valid) {
            return mcpError(semantic.errors.join("\n"));
          }
        }

        const placement = await resolveCurriculumPlacement(
          {
            lessonId: args.lesson_id,
            unitId: args.unit_id,
            gradeId: args.grade_id,
          },
          {
            lessonId: oldQuiz.lessonId,
            unitId: oldQuiz.unitId,
            gradeId: oldQuiz.gradeId,
          },
        );

        const computedTotalPoints =
          sanitizedSections !== undefined
            ? calculateQuizTotalPoints(sanitizedSections)
            : undefined;

        const updated = await db.$transaction(
          async (tx) => {
            await tx.quiz.update({
              where: { id: oldQuiz.id },
              data: {
                ...(args.title !== undefined ? { title: args.title.trim() } : {}),
                ...(args.description !== undefined ? { description: args.description } : {}),
                ...(args.category_type !== undefined
                  ? { categoryType: args.category_type }
                  : {}),
                ...(args.custom_title !== undefined ? { customTitle: args.custom_title } : {}),
                ...(args.order !== undefined ? { order: args.order } : {}),
                ...(args.duration !== undefined ? { duration: args.duration } : {}),
                ...(args.result_visibility !== undefined
                  ? { resultVisibility: args.result_visibility }
                  : {}),
                ...(args.max_attempts !== undefined ? { maxAttempts: args.max_attempts } : {}),
                ...(args.shuffle_questions !== undefined
                  ? { shuffleQuestions: args.shuffle_questions }
                  : {}),
                ...(args.shuffle_options !== undefined
                  ? { shuffleOptions: args.shuffle_options }
                  : {}),
                ...(args.is_visible !== undefined ? { isVisible: args.is_visible } : {}),
                lessonId: placement.lessonId,
                unitId: placement.unitId,
                gradeId: placement.gradeId,
                ...(computedTotalPoints !== undefined
                  ? { totalPoints: computedTotalPoints }
                  : {}),
              },
            });

            if (sanitizedSections !== undefined) {
              await syncQuizSectionsGraph(
                tx as unknown as QuizGraphTx,
                oldQuiz.id,
                oldQuiz,
                sanitizedSections,
              );
            }

            return tx.quiz.findUniqueOrThrow({
              where: { id: oldQuiz.id },
              include: { _count: { select: { questions: true, attempts: true } } },
            });
          },
          { timeout: 20_000 },
        );

        invalidateQuizPublicCache(updated.id);

        await logActivity({
          action: "UPDATE",
          entityType: "quiz",
          entityId: updated.id,
          entityName: updated.title,
          userId: actor.userId,
        });

        const previewUrl = adminUrl(actor, `/admin/quizzes/${updated.id}/preview`);
        return mcpJson(
          {
            id: updated.id,
            title: updated.title,
            status: updated.status,
            isVisible: updated.isVisible,
            questionCount: updated._count.questions,
            totalPoints: updated.totalPoints,
            previewUrl,
            editUrl,
          },
          `تم تحديث الاختبار **${updated.title}** (ID: \`${updated.id}\`).\n- رابط المعاينة: ${previewUrl}\n- رابط التعديل: ${editUrl}`,
        );
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر تحديث الاختبار"));
      }
    },
  );

  server.registerTool(
    "platform_set_quiz_publish_state",
    {
      title: "Publish, Schedule, or Unpublish Quiz",
      description: `Explicitly publish a Quiz, schedule it for a future Egypt time, revert it to DRAFT, or toggle visibility.
Only call this when the teacher explicitly asks to publish, schedule, unpublish, or hide a quiz.

For 'SCHEDULED', pass publish_at as Egypt local time (e.g. '2026-12-30T18:00') or ISO UTC string.
Validates that all NATIVE quiz questions and answer keys are complete before publishing or scheduling.`,
      inputSchema: z.strictObject({
        quiz_id: z.string().min(1).max(64).describe("Quiz ID"),
        status: z
          .enum(["DRAFT", "SCHEDULED", "PUBLISHED"])
          .optional()
          .describe("Target publish status"),
        publish_at: z
          .string()
          .optional()
          .nullable()
          .describe("Required when status='SCHEDULED' (Egypt wall-clock 'YYYY-MM-DDTHH:mm' or ISO UTC)"),
        is_visible: z
          .boolean()
          .optional()
          .describe("Optional manual visibility flag"),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        const oldQuiz = await db.quiz.findUnique({
          where: { id: args.quiz_id },
          include: { questions: true },
        });
        if (!oldQuiz) {
          return mcpError(`الاختبار '${args.quiz_id}' غير موجود.`);
        }

        let parsedPublishAt: Date | null | undefined = undefined;
        if (args.publish_at !== undefined) {
          if (args.publish_at === null || args.publish_at.trim() === "") {
            parsedPublishAt = null;
          } else {
            const parsed = parseEgyptOrIsoDate(args.publish_at);
            if (!parsed) {
              return mcpError(
                `صيغة التاريخ '${args.publish_at}' غير صالحة. استخدم صيغة مثل '2026-12-30T18:00' بتوقيت مصر.`,
              );
            }
            parsedPublishAt = parsed;
          }
        }

        if (args.status === "SCHEDULED" && !parsedPublishAt) {
          return mcpError(
            "عند اختيار SCHEDULED يجب تمرير publish_at بموعد مستقبلي بتوقيت مصر (مثل '2026-12-30T18:00').",
          );
        }

        const publish = resolveUpdatePublishState({
          current: { status: oldQuiz.status, publishAt: oldQuiz.publishAt },
          next: {
            status: args.status,
            publishAt: parsedPublishAt,
          },
        });

        if (oldQuiz.mode === "NATIVE" && publish.status !== "DRAFT") {
          const validation = validateExistingQuizForPublish(oldQuiz.questions);
          if (!validation.valid) {
            return mcpError(
              `لا يمكن نشر/جدولة الاختبار قبل استكمال الأسئلة:\n- ${validation.errors.join("\n- ")}`,
            );
          }
        }

        const updated = await db.quiz.update({
          where: { id: oldQuiz.id },
          data: {
            status: publish.status,
            publishAt: publish.publishAt,
            ...(args.is_visible !== undefined ? { isVisible: args.is_visible } : {}),
          },
        });

        invalidateQuizPublicCache(updated.id);

        await logActivity({
          action: publish.activityAction,
          entityType: "quiz",
          entityId: updated.id,
          entityName: updated.title,
          userId: actor.userId,
          metadata: updated.publishAt
            ? { publishAt: formatEgyptDate(updated.publishAt) }
            : undefined,
        });

        const publishAtEgypt = updated.publishAt
          ? formatEgyptDate(updated.publishAt)
          : null;
        const publicUrl = `${actor.origin.replace(/\/+$/, "")}/quizzes/${updated.id}`;

        return mcpJson(
          {
            id: updated.id,
            title: updated.title,
            status: updated.status,
            isVisible: updated.isVisible,
            publishAtEgypt,
            publicUrl: updated.status === "PUBLISHED" && updated.isVisible ? publicUrl : null,
          },
          `تم تحديث حالة الاختبار **${updated.title}** إلى \`${updated.status}\`${publishAtEgypt ? ` (موعد النشر بتوقيت مصر: ${publishAtEgypt})` : ""}${updated.isVisible ? "" : " (مخفي)"}.${updated.status === "PUBLISHED" && updated.isVisible ? `\nرابط الاختبار للطلاب: ${publicUrl}` : ""}`,
        );
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر تغيير حالة نشر الاختبار"));
      }
    },
  );
}
