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
  parseEgyptOrIsoDate,
} from "@/lib/mcp/helpers";
import { isHttpUrl, isSafeMediaPathOrUrl } from "@/lib/urlSafety";
import type { McpServer } from "@modelcontextprotocol/server";
import type { Prisma } from "@prisma/client";
import * as z from "zod/v4";

export function registerAnswerAndMediaTools(server: McpServer, actor: McpActor) {
  server.registerTool(
    "platform_list_answers",
    {
      title: "List Study Answers",
      description: `List Study Answers (إجابات الدروس والوحدات) with filters by grade_id, unit_id, lesson_id, type, status, or search text.`,
      inputSchema: z.strictObject({
        grade_id: z.string().max(64).optional(),
        unit_id: z.string().max(64).optional(),
        lesson_id: z.string().max(64).optional(),
        category_type: z
          .enum(["LESSON", "UNIT_EXERCISE", "EXAM", "OTHER"])
          .optional(),
        type: z.enum(["PDF", "IMAGE", "YOUTUBE", "DRIVE", "EXTERNAL_LINK"]).optional(),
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
        }) as Prisma.AnswerWhereInput;

        const where: Prisma.AnswerWhereInput = {
          ...baseWhere,
          ...(args.type ? { type: args.type } : {}),
          ...(args.status ? { status: args.status } : {}),
          ...(args.search?.trim()
            ? { title: { contains: args.search.trim(), mode: "insensitive" } }
            : {}),
        };

        const [total, answers] = await Promise.all([
          db.answer.count({ where }),
          db.answer.findMany({
            where,
            orderBy: [{ order: "asc" }, { createdAt: "desc" }],
            skip: args.offset,
            take: args.limit,
            include: {
              grade: { select: { id: true, name: true } },
              unit: { select: { id: true, name: true } },
              lesson: { select: { id: true, name: true } },
            },
          }),
        ]);

        const items = answers.map((a) => ({
          id: a.id,
          title: a.title,
          type: a.type,
          categoryType: a.categoryType,
          status: a.status,
          isVisible: a.isVisible,
          publishAtEgypt: a.publishAt ? formatEgyptDate(a.publishAt) : null,
          url: a.url,
          externalUrl: a.externalUrl,
          imageCount: a.images.length,
          placement: {
            grade: a.grade?.name ?? null,
            unit: a.unit?.name ?? null,
            lesson: a.lesson?.name ?? null,
          },
          editUrl: adminUrl(actor, `/admin/answers/${a.id}/edit`),
        }));

        return formatPaginatedResult({
          items,
          total,
          offset: args.offset,
          responseFormat: args.response_format,
          renderMarkdown: (slice, meta) => {
            if (slice.length === 0) {
              return "لا توجد إجابات مطابقة للبحث.";
            }
            const lines = [
              `# إجابات الدروس والتمارين (عرض ${slice.length} من ${meta.total})`,
              "",
            ];
            for (const a of slice) {
              const loc = [a.placement.grade, a.placement.unit, a.placement.lesson]
                .filter(Boolean)
                .join(" ← ");
              lines.push(
                `- **${a.title}** (ID: \`${a.id}\`) | النوع: \`${a.type}\` | الحالة: \`${a.status}\`${a.isVisible ? "" : " (مخفي)"}${loc ? ` | ${loc}` : ""}`,
              );
            }
            if (meta.hasMore && meta.nextOffset !== undefined) {
              lines.push("", `للمزيد استدعِ الأداة بـ offset=${meta.nextOffset}.`);
            }
            return lines.join("\n");
          },
        });
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر جلب الإجابات"));
      }
    },
  );

  server.registerTool(
    "platform_create_answer",
    {
      title: "Create Study Answer (Draft Only)",
      description: `Create a new Study Answer (إجابة درس/وحدة/امتحان) as DRAFT.
Supports:
- YOUTUBE (provide 'url' with a valid YouTube link)
- EXTERNAL_LINK (provide 'external_url' with a valid http/https link — never legacy DRIVE)
- PDF or IMAGE (link an existing uploaded Media Asset path found via platform_list_media_assets)

SAFETY RULE: Always creates as DRAFT. Use platform_set_answer_publish_state explicitly to publish or schedule.`,
      inputSchema: z.strictObject({
        title: z.string().min(1).max(300),
        description: z.string().max(5_000).optional().nullable(),
        type: z.enum(["YOUTUBE", "EXTERNAL_LINK", "PDF", "IMAGE"]),
        url: z.string().max(1_000).optional().default(""),
        external_url: z.string().max(1_000).optional().nullable(),
        images: z.array(z.string().max(1_000)).max(100).optional().default([]),
        grade_id: z.string().max(64).optional().nullable(),
        unit_id: z.string().max(64).optional().nullable(),
        lesson_id: z.string().max(64).optional().nullable(),
        category_type: z.enum(["LESSON", "UNIT_EXERCISE", "EXAM", "OTHER"]),
        custom_title: z.string().max(200).optional().nullable(),
        order: z.number().int().min(0).default(0),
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
        if (!args.grade_id && !args.unit_id && !args.lesson_id) {
          return mcpError(
            "يجب تحديد grade_id أو unit_id أو lesson_id. استدعِ platform_get_curriculum_tree أولاً.",
          );
        }

        if (args.type === "EXTERNAL_LINK") {
          if (!args.external_url || !isHttpUrl(args.external_url)) {
            return mcpError(
              "للنوع EXTERNAL_LINK يجب تمرير external_url صالح يبدأ بـ http:// أو https://.",
            );
          }
        } else if (args.type === "YOUTUBE") {
          if (!args.url || !isHttpUrl(args.url)) {
            return mcpError(
              "للنوع YOUTUBE يجب تمرير رابط يوتيوب صالح في url.",
            );
          }
        } else if (args.type === "PDF") {
          if (!args.url || !isSafeMediaPathOrUrl(args.url)) {
            return mcpError(
              "للنوع PDF يجب تمرير مسار ملف مرفوع مسبقاً في url (ابحث في platform_list_media_assets أو ارفع الملف من لوحة التحكم).",
            );
          }
        } else if (args.type === "IMAGE") {
          const allImgs = args.images.length > 0 ? args.images : args.url ? [args.url] : [];
          if (allImgs.length === 0 || allImgs.some((img) => !isSafeMediaPathOrUrl(img))) {
            return mcpError(
              "للنوع IMAGE يجب تمرير مسار صورة واحدة على الأقل مرفوعة مسبقاً (عبر platform_list_media_assets).",
            );
          }
        }

        const placement = await resolveCurriculumPlacement({
          lessonId: args.lesson_id ?? null,
          unitId: args.unit_id ?? null,
          gradeId: args.grade_id ?? null,
        });

        const answer = await db.answer.create({
          data: {
            title: args.title.trim(),
            description: args.description ?? null,
            type: args.type,
            url: args.url || "",
            externalUrl: args.external_url ?? null,
            images: args.images,
            thumbnails: [],
            lessonId: placement.lessonId,
            unitId: placement.unitId,
            gradeId: placement.gradeId,
            categoryType: args.category_type,
            customTitle: args.custom_title ?? null,
            order: args.order,
            // Safety guardrail: always DRAFT on create
            status: "DRAFT",
            publishAt: null,
            isVisible: true,
          },
        });

        await logActivity({
          action: "CREATE",
          entityType: "answer",
          entityId: answer.id,
          entityName: answer.title,
          userId: actor.userId,
        });

        const editUrl = adminUrl(actor, `/admin/answers/${answer.id}/edit`);
        return mcpJson(
          {
            id: answer.id,
            title: answer.title,
            type: answer.type,
            status: answer.status,
            editUrl,
          },
          `تم إنشاء الإجابة **${answer.title}** كـ **مسودة (DRAFT)** (ID: \`${answer.id}\`).\nرابط التعديل: ${editUrl}\nلنشرها أو جدولتها استدعِ \`platform_set_answer_publish_state\`.`,
        );
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر إنشاء الإجابة"));
      }
    },
  );

  server.registerTool(
    "platform_update_answer",
    {
      title: "Update Study Answer",
      description: `Update a Study Answer's title, description, links, curriculum placement, order, or visibility (set is_visible=false to hide without deleting).`,
      inputSchema: z.strictObject({
        answer_id: z.string().min(1).max(64),
        title: z.string().min(1).max(300).optional(),
        description: z.string().max(5_000).optional().nullable(),
        url: z.string().max(1_000).optional(),
        external_url: z.string().max(1_000).optional().nullable(),
        grade_id: z.string().max(64).optional().nullable(),
        unit_id: z.string().max(64).optional().nullable(),
        lesson_id: z.string().max(64).optional().nullable(),
        category_type: z
          .enum(["LESSON", "UNIT_EXERCISE", "EXAM", "OTHER"])
          .optional(),
        custom_title: z.string().max(200).optional().nullable(),
        order: z.number().int().min(0).optional(),
        is_visible: z.boolean().optional(),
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
        const oldAnswer = await db.answer.findUnique({
          where: { id: args.answer_id },
        });
        if (!oldAnswer) {
          return mcpError(`الإجابة '${args.answer_id}' غير موجودة.`);
        }

        if (args.external_url && !isHttpUrl(args.external_url)) {
          return mcpError("الرابط الخارجي يجب أن يبدأ بـ http:// أو https://");
        }
        if (args.url && !isSafeMediaPathOrUrl(args.url)) {
          return mcpError("قيمة url غير صالحة.");
        }

        const placement = await resolveCurriculumPlacement(
          {
            lessonId: args.lesson_id,
            unitId: args.unit_id,
            gradeId: args.grade_id,
          },
          {
            lessonId: oldAnswer.lessonId,
            unitId: oldAnswer.unitId,
            gradeId: oldAnswer.gradeId,
          },
        );

        const updated = await db.answer.update({
          where: { id: oldAnswer.id },
          data: {
            ...(args.title !== undefined ? { title: args.title.trim() } : {}),
            ...(args.description !== undefined ? { description: args.description } : {}),
            ...(args.url !== undefined ? { url: args.url } : {}),
            ...(args.external_url !== undefined ? { externalUrl: args.external_url } : {}),
            ...(args.category_type !== undefined
              ? { categoryType: args.category_type }
              : {}),
            ...(args.custom_title !== undefined ? { customTitle: args.custom_title } : {}),
            ...(args.order !== undefined ? { order: args.order } : {}),
            ...(args.is_visible !== undefined ? { isVisible: args.is_visible } : {}),
            lessonId: placement.lessonId,
            unitId: placement.unitId,
            gradeId: placement.gradeId,
          },
        });

        await logActivity({
          action: "UPDATE",
          entityType: "answer",
          entityId: updated.id,
          entityName: updated.title,
          userId: actor.userId,
        });

        const editUrl = adminUrl(actor, `/admin/answers/${updated.id}/edit`);
        return mcpJson(
          {
            id: updated.id,
            title: updated.title,
            status: updated.status,
            isVisible: updated.isVisible,
            editUrl,
          },
          `تم تحديث الإجابة **${updated.title}** (ID: \`${updated.id}\`).\nرابط التعديل: ${editUrl}`,
        );
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر تحديث الإجابة"));
      }
    },
  );

  server.registerTool(
    "platform_set_answer_publish_state",
    {
      title: "Publish, Schedule, or Unpublish Study Answer",
      description: `Explicitly publish, schedule (Egypt local time 'YYYY-MM-DDTHH:mm' or ISO UTC), revert to DRAFT, or toggle visibility of a Study Answer.`,
      inputSchema: z.strictObject({
        answer_id: z.string().min(1).max(64),
        status: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED"]).optional(),
        publish_at: z.string().optional().nullable(),
        is_visible: z.boolean().optional(),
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
        const oldAnswer = await db.answer.findUnique({
          where: { id: args.answer_id },
        });
        if (!oldAnswer) {
          return mcpError(`الإجابة '${args.answer_id}' غير موجودة.`);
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
            "عند اختيار SCHEDULED يجب تمرير publish_at بموعد مستقبلي بتوقيت مصر.",
          );
        }

        const publish = resolveUpdatePublishState({
          current: { status: oldAnswer.status, publishAt: oldAnswer.publishAt },
          next: { status: args.status, publishAt: parsedPublishAt },
        });

        const updated = await db.answer.update({
          where: { id: oldAnswer.id },
          data: {
            status: publish.status,
            publishAt: publish.publishAt,
            ...(args.is_visible !== undefined ? { isVisible: args.is_visible } : {}),
          },
        });

        await logActivity({
          action: publish.activityAction,
          entityType: "answer",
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
        return mcpJson(
          {
            id: updated.id,
            title: updated.title,
            status: updated.status,
            isVisible: updated.isVisible,
            publishAtEgypt,
          },
          `تم تحديث حالة نشر الإجابة **${updated.title}** إلى \`${updated.status}\`${publishAtEgypt ? ` (موعد النشر بتوقيت مصر: ${publishAtEgypt})` : ""}.`,
        );
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر تغيير حالة نشر الإجابة"));
      }
    },
  );

  server.registerTool(
    "platform_list_media_assets",
    {
      title: "List Uploaded Media Assets",
      description: `Search active uploaded Media Assets (PDFs and images already uploaded via the Admin Panel) so you can reference their paths in Study Answers, Quizzes, or Honor Roll Students.`,
      inputSchema: z.strictObject({
        type: z.enum(["PDF", "IMAGE", "THUMBNAIL"]).optional(),
        used_in: z.enum(["ANSWER", "STUDENT", "QUIZ", "OTHER"]).optional(),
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
        const where: Prisma.FileWhereInput = {
          isActive: true,
          ...(args.type ? { type: args.type } : {}),
          ...(args.used_in ? { usedIn: args.used_in } : {}),
          ...(args.search?.trim()
            ? {
                OR: [
                  { originalName: { contains: args.search.trim(), mode: "insensitive" } },
                  { path: { contains: args.search.trim(), mode: "insensitive" } },
                ],
              }
            : {}),
        };

        const [total, files] = await Promise.all([
          db.file.count({ where }),
          db.file.findMany({
            where,
            orderBy: { createdAt: "desc" },
            skip: args.offset,
            take: args.limit,
          }),
        ]);

        const items = files.map((f) => ({
          id: f.id,
          originalName: f.originalName,
          path: f.path,
          type: f.type,
          usedIn: f.usedIn,
          sizeBytes: f.size,
          isOrphaned: f.isOrphaned,
          createdAtEgypt: formatEgyptDate(f.createdAt),
        }));

        return formatPaginatedResult({
          items,
          total,
          offset: args.offset,
          responseFormat: args.response_format,
          renderMarkdown: (slice, meta) => {
            if (slice.length === 0) {
              return "لا توجد ملفات مرفوعة مطابقة للبحث.";
            }
            const lines = [
              `# مكتبة الملفات المرفوعة (عرض ${slice.length} من ${meta.total})`,
              "",
            ];
            for (const f of slice) {
              lines.push(
                `- **${f.originalName}** (\`${f.type}\` | \`${f.usedIn}\`) — المسار: \`${f.path}\` (${Math.round(f.sizeBytes / 1024)} KB)`,
              );
            }
            if (meta.hasMore && meta.nextOffset !== undefined) {
              lines.push("", `للمزيد استدعِ الأداة بـ offset=${meta.nextOffset}.`);
            }
            return lines.join("\n");
          },
        });
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر جلب الملفات"));
      }
    },
  );
}
