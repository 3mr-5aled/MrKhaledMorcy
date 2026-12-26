import { logActivity } from "@/lib/activity";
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
import {
  computeCodesSummary,
  generateUniqueSessionCodes,
  mapSessionForResponse,
} from "@/lib/sessions";
import { isHttpUrl } from "@/lib/urlSafety";
import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

export function registerSessionTools(server: McpServer, actor: McpActor) {
  server.registerTool(
    "platform_list_live_sessions",
    {
      title: "List Live Sessions",
      description: `List scheduled Live Sessions (الحصص المباشرة) with status (Upcoming/Live/Finished), Egypt time, meeting links, and Session Code attendance analytics.`,
      inputSchema: z.strictObject({
        grade_id: z.string().max(64).optional(),
        status: z.enum(["Upcoming", "Live", "Finished"]).optional(),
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
        const rawSessions = await db.liveSession.findMany({
          where: args.grade_id ? { gradeId: args.grade_id } : undefined,
          orderBy: { sessionDateTime: "desc" },
          include: {
            grade: { select: { id: true, name: true } },
            _count: { select: { codes: true, attendance: true } },
          },
        });

        const now = new Date();
        const mapped = rawSessions
          .map((item) => {
            const s = mapSessionForResponse(item, { includeLink: true, now });
            return {
              id: s.id,
              title: s.title,
              slug: s.slug,
              gradeId: s.gradeId,
              gradeName: s.grade.name,
              status: s.status,
              formattedSessionDateTime: s.formattedSessionDateTime,
              durationMinutes: s.durationMinutes,
              sessionLink: s.sessionLink ?? null,
              whatsappLink: s.whatsappLink ?? null,
              analytics: s.analytics,
              adminUrl: adminUrl(actor, `/admin/sessions/${s.id}`),
            };
          })
          .filter((s) => (!args.status ? true : s.status === args.status));

        const slice = mapped.slice(args.offset, args.offset + args.limit);

        return formatPaginatedResult({
          items: slice,
          total: mapped.length,
          offset: args.offset,
          responseFormat: args.response_format,
          renderMarkdown: (items, meta) => {
            if (items.length === 0) {
              return "لا توجد حصص مباشرة مطابقة للبحث.";
            }
            const lines = [
              `# الحصص المباشرة (عرض ${items.length} من ${meta.total})`,
              "",
            ];
            for (const s of items) {
              lines.push(
                `- **${s.title}** (ID: \`${s.id}\`) | ${s.gradeName} | الحالة: \`${s.status}\` | الموعد: ${s.formattedSessionDateTime} (${s.durationMinutes} دقيقة) | الأكواد: ${s.analytics.redeemedCodes}/${s.analytics.totalGenerated} (${s.analytics.attendanceRate}%)`,
              );
            }
            if (meta.hasMore && meta.nextOffset !== undefined) {
              lines.push("", `للمزيد استدعِ الأداة بـ offset=${meta.nextOffset}.`);
            }
            return lines.join("\n");
          },
        });
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر جلب الحصص المباشرة"));
      }
    },
  );

  server.registerTool(
    "platform_upsert_live_session",
    {
      title: "Create or Update Live Session",
      description: `Create a new Live Session (حصة مباشرة) or update an existing one when 'id' is provided.
Pass session_date_time in Egypt local time (e.g. '2026-12-30T20:00') or ISO UTC string. Meeting links open automatically 20 minutes before start time.`,
      inputSchema: z.strictObject({
        id: z
          .string()
          .min(1)
          .max(64)
          .optional()
          .describe("Provide existing Live Session ID to update; omit to create"),
        title: z.string().min(1).max(200),
        slug: z
          .string()
          .max(20)
          .optional()
          .default("")
          .describe("Short uppercase prefix for Session Codes (e.g. 'REV1')"),
        description: z.string().max(3_000).optional().nullable(),
        session_link: z
          .string()
          .max(1_000)
          .refine((val) => isHttpUrl(val), "رابط الحصة غير صالح"),
        whatsapp_link: z
          .string()
          .max(1_000)
          .refine((val) => !val || isHttpUrl(val), "رابط الواتساب غير صالح")
          .optional()
          .nullable(),
        session_date_time: z
          .string()
          .min(1)
          .describe("Session start date/time in Egypt local time ('YYYY-MM-DDTHH:mm') or ISO UTC"),
        duration_minutes: z.number().int().min(1).max(600).default(120),
        grade_id: z.string().min(1).max(64),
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
        const grade = await db.grade.findUnique({ where: { id: args.grade_id } });
        if (!grade) {
          return mcpError(
            `الصف الدراسي '${args.grade_id}' غير موجود. استدعِ platform_get_curriculum_tree أولاً.`,
          );
        }

        const sessionDateTime = parseEgyptOrIsoDate(args.session_date_time);
        if (!sessionDateTime) {
          return mcpError(
            `ميعاد الحصة '${args.session_date_time}' غير صالح. استخدم صيغة مثل '2026-12-30T20:00'.`,
          );
        }

        if (args.id) {
          const oldSession = await db.liveSession.findUnique({
            where: { id: args.id },
          });
          if (!oldSession) {
            return mcpError(`الحصة المباشرة '${args.id}' غير موجودة.`);
          }

          const gradeChanged = args.grade_id !== oldSession.gradeId;
          const updated = await db.$transaction(async (tx) => {
            if (gradeChanged) {
              await tx.sessionCode.updateMany({
                where: { sessionId: oldSession.id },
                data: { gradeId: args.grade_id },
              });
            }
            return tx.liveSession.update({
              where: { id: oldSession.id },
              data: {
                title: args.title.trim(),
                slug: args.slug.trim().toUpperCase() || oldSession.slug,
                description: args.description ?? null,
                sessionLink: args.session_link,
                whatsappLink: args.whatsapp_link || null,
                sessionDateTime,
                durationMinutes: args.duration_minutes,
                gradeId: args.grade_id,
              },
              include: {
                grade: true,
                _count: { select: { codes: true, attendance: true } },
              },
            });
          });

          await logActivity({
            action: "UPDATE",
            entityType: "session",
            entityId: updated.id,
            entityName: updated.title,
            userId: actor.userId,
          });

          const mapped = mapSessionForResponse(updated, { includeLink: true });
          const sessionUrl = adminUrl(actor, `/admin/sessions/${updated.id}`);
          return mcpJson(
            { action: "updated", session: mapped, adminUrl: sessionUrl },
            `تم تحديث الحصة المباشرة **${updated.title}** (ID: \`${updated.id}\`) — الموعد: ${mapped.formattedSessionDateTime}.\nرابط الإدارة: ${sessionUrl}`,
          );
        }

        const created = await db.liveSession.create({
          data: {
            title: args.title.trim(),
            slug: args.slug.trim().toUpperCase() || "SESSION",
            description: args.description ?? null,
            sessionLink: args.session_link,
            whatsappLink: args.whatsapp_link || null,
            sessionDateTime,
            durationMinutes: args.duration_minutes,
            gradeId: args.grade_id,
          },
          include: {
            grade: true,
            _count: { select: { codes: true, attendance: true } },
          },
        });

        await logActivity({
          action: "CREATE",
          entityType: "session",
          entityId: created.id,
          entityName: created.title,
          userId: actor.userId,
        });

        const mapped = mapSessionForResponse(created, { includeLink: true });
        const sessionUrl = adminUrl(actor, `/admin/sessions/${created.id}`);
        return mcpJson(
          { action: "created", session: mapped, adminUrl: sessionUrl },
          `تم إنشاء الحصة المباشرة **${created.title}** (ID: \`${created.id}\`) لـ **${created.grade.name}** — الموعد: ${mapped.formattedSessionDateTime}.\nرابط الإدارة وتوليد الأكواد: ${sessionUrl}`,
        );
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر حفظ الحصة المباشرة"));
      }
    },
  );

  server.registerTool(
    "platform_generate_session_codes",
    {
      title: "Generate Live Session Access Codes",
      description: `Generate 1 to 500 unique single-student Session Codes for an existing Live Session.
Returns the newly generated codes (up to 50 inline in markdown; for larger batches use the direct print/export URL in the Admin UI).`,
      inputSchema: z.strictObject({
        session_id: z.string().min(1).max(64).describe("Live Session ID"),
        count: z
          .number()
          .int()
          .min(1)
          .max(500)
          .describe("Number of new unique Session Codes to generate (1..500)"),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ session_id, count }) => {
      try {
        const liveSession = await db.liveSession.findUnique({
          where: { id: session_id },
          include: { grade: { select: { name: true } } },
        });
        if (!liveSession) {
          return mcpError(`الحصة المباشرة '${session_id}' غير موجودة.`);
        }

        const beforeTime = new Date();
        const result = await generateUniqueSessionCodes({
          sessionId: liveSession.id,
          gradeId: liveSession.gradeId,
          sessionSlug: liveSession.slug,
          count,
        });

        if (!result.ok) {
          return mcpError(result.error);
        }

        await logActivity({
          action: "CREATE",
          entityType: "session",
          entityId: liveSession.id,
          entityName: `${liveSession.title} (+${result.created} codes)`,
          userId: actor.userId,
        });

        const allCodes = await db.sessionCode.findMany({
          where: { sessionId: liveSession.id },
          orderBy: { createdAt: "desc" },
          select: { code: true, isRedeemed: true, createdAt: true },
        });

        const newCodes = allCodes
          .filter((c) => c.createdAt >= beforeTime)
          .slice(0, result.created)
          .map((c) => c.code);
        const analytics = computeCodesSummary(allCodes);
        const printUrl = adminUrl(actor, `/admin/sessions/${liveSession.id}/print`);
        const sessionUrl = adminUrl(actor, `/admin/sessions/${liveSession.id}`);

        const previewCodes = newCodes.slice(0, 50);
        const lines = [
          `تم توليد **${result.created} كود جديد** للحصة **${liveSession.title}** (${liveSession.grade.name}).`,
          `- إجمالي الأكواد الآن: ${analytics.totalGenerated} (المستخدم: ${analytics.redeemedCodes} | المتاح: ${analytics.unusedCodes})`,
          `- رابط طباعة الأكواد / QR: ${printUrl}`,
          `- رابط إدارة الحصة: ${sessionUrl}`,
        ];
        if (previewCodes.length > 0) {
          lines.push(
            "",
            previewCodes.length < newCodes.length
              ? `أول ${previewCodes.length} كود جديد:`
              : "الأكواد الجديدة:",
            ...previewCodes.map((code) => `- \`${code}\``),
          );
        }

        return mcpJson(
          {
            sessionId: liveSession.id,
            createdCount: result.created,
            analytics,
            sampleNewCodes: previewCodes,
            printUrl,
            sessionUrl,
          },
          lines.join("\n"),
        );
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر توليد أكواد الحصة"));
      }
    },
  );
}
