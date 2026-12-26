import { logActivity } from "@/lib/activity";
import { db } from "@/lib/db";
import type { McpActor } from "@/lib/mcpOAuth";
import {
  adminUrl,
  formatPaginatedResult,
  mapPrismaToolError,
  mcpError,
  mcpJson,
} from "@/lib/mcp/helpers";
import { isSafeMediaPathOrUrl } from "@/lib/urlSafety";
import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

const POSITION_PRIORITY: Record<string, number> = {
  FIRST: 1,
  SECOND: 2,
  THIRD: 3,
  NONE: 4,
};

export function registerStudentTools(server: McpServer, actor: McpActor) {
  server.registerTool(
    "platform_list_honor_roll",
    {
      title: "List Honor Roll Students",
      description: `List Honor Roll Students (طلاب لوحة الشرف) sorted by rank position (FIRST > SECOND > THIRD > NONE), score percentage, and Arabic name.
Note: Honor Roll Students are distinct from Quiz Participants.`,
      inputSchema: z.strictObject({
        grade_id: z.string().max(64).optional(),
        visible_only: z.boolean().default(false),
        limit: z.number().int().min(1).max(100).default(30),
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
        const students = await db.student.findMany({
          where: {
            ...(args.grade_id ? { gradeId: args.grade_id } : {}),
            ...(args.visible_only ? { isVisible: true } : {}),
          },
          include: {
            grade: { select: { id: true, name: true, stage: true } },
          },
        });

        const sorted = students.sort((a, b) => {
          const posDiff =
            (POSITION_PRIORITY[a.position] ?? 4) -
            (POSITION_PRIORITY[b.position] ?? 4);
          if (posDiff !== 0) return posDiff;
          const pctA = a.testGrade ? (a.studentGrade / a.testGrade) * 100 : 0;
          const pctB = b.testGrade ? (b.studentGrade / b.testGrade) * 100 : 0;
          if (pctA !== pctB) return pctB - pctA;
          return a.name.localeCompare(b.name, "ar");
        });

        const pageSlice = sorted.slice(args.offset, args.offset + args.limit).map((s) => ({
          id: s.id,
          name: s.name,
          gradeId: s.gradeId,
          gradeName: s.grade.name,
          studentGrade: s.studentGrade,
          testGrade: s.testGrade,
          percentage: s.testGrade
            ? Math.round((s.studentGrade / s.testGrade) * 1000) / 10
            : 0,
          position: s.position,
          isVisible: s.isVisible,
          hasImage: Boolean(s.image),
        }));

        return formatPaginatedResult({
          items: pageSlice,
          total: sorted.length,
          offset: args.offset,
          responseFormat: args.response_format,
          renderMarkdown: (slice, meta) => {
            if (slice.length === 0) {
              return "لا يوجد طلاب في لوحة الشرف مطابقة للفلتر.";
            }
            const lines = [
              `# لوحة الشرف (عرض ${slice.length} من ${meta.total})`,
              "",
            ];
            for (const s of slice) {
              lines.push(
                `- **${s.name}** (ID: \`${s.id}\`) | ${s.gradeName} | الدرجة: ${s.studentGrade}/${s.testGrade} (${s.percentage}%) | المركز: \`${s.position}\`${s.isVisible ? "" : " (مخفي)"}`,
              );
            }
            if (meta.hasMore && meta.nextOffset !== undefined) {
              lines.push("", `للمزيد استدعِ الأداة بـ offset=${meta.nextOffset}.`);
            }
            return lines.join("\n");
          },
        });
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر جلب لوحة الشرف"));
      }
    },
  );

  server.registerTool(
    "platform_upsert_honor_roll_student",
    {
      title: "Create or Update Honor Roll Student",
      description: `Add a new Honor Roll Student (طالب في لوحة الشرف) or update an existing one when 'id' is provided.
Photo is optional (platform shows a clean avatar placeholder when omitted). Set is_visible=false to hide without deleting.`,
      inputSchema: z.strictObject({
        id: z
          .string()
          .min(1)
          .max(64)
          .optional()
          .describe("Provide existing Honor Roll Student ID to update; omit to create"),
        name: z.string().min(1).max(150).describe("Student's full name in Arabic"),
        grade_id: z.string().min(1).max(64).describe("Grade ID"),
        student_grade: z.number().int().min(0).max(10_000),
        test_grade: z.number().int().min(1).max(10_000),
        position: z.enum(["FIRST", "SECOND", "THIRD", "NONE"]).default("NONE"),
        image: z
          .string()
          .max(1_000)
          .refine((val) => !val || isSafeMediaPathOrUrl(val), "Invalid image path")
          .optional()
          .nullable()
          .describe("Optional path to an already-uploaded Media Asset"),
        is_visible: z.boolean().default(true),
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

        if (args.student_grade > args.test_grade) {
          return mcpError(
            `درجة الطالب (${args.student_grade}) أكبر من الدرجة النهائية للاختبار (${args.test_grade}). راجع الدرجات.`,
          );
        }

        if (args.id) {
          const existing = await db.student.findUnique({ where: { id: args.id } });
          if (!existing) {
            return mcpError(`الطالب '${args.id}' غير موجود في لوحة الشرف.`);
          }

          const updated = await db.student.update({
            where: { id: args.id },
            data: {
              name: args.name.trim(),
              gradeId: args.grade_id,
              studentGrade: args.student_grade,
              testGrade: args.test_grade,
              position: args.position,
              ...(args.image !== undefined ? { image: args.image } : {}),
              isVisible: args.is_visible,
            },
            include: { grade: { select: { name: true } } },
          });

          await logActivity({
            action: "UPDATE",
            entityType: "student",
            entityId: updated.id,
            entityName: updated.name,
            userId: actor.userId,
          });

          return mcpJson(
            {
              action: "updated",
              student: updated,
              adminUrl: adminUrl(actor, "/admin/students"),
            },
            `تم تحديث الطالب **${updated.name}** (${updated.studentGrade}/${updated.testGrade} — ${updated.grade.name}) في لوحة الشرف.`,
          );
        }

        const created = await db.student.create({
          data: {
            name: args.name.trim(),
            gradeId: args.grade_id,
            studentGrade: args.student_grade,
            testGrade: args.test_grade,
            position: args.position,
            image: args.image ?? null,
            isVisible: args.is_visible,
          },
          include: { grade: { select: { name: true } } },
        });

        await logActivity({
          action: "CREATE",
          entityType: "student",
          entityId: created.id,
          entityName: created.name,
          userId: actor.userId,
        });

        return mcpJson(
          {
            action: "created",
            student: created,
            adminUrl: adminUrl(actor, "/admin/students"),
          },
          `تمت إضافة الطالب **${created.name}** (${created.studentGrade}/${created.testGrade} — ${created.grade.name}) إلى لوحة الشرف.\nرابط الإدارة: ${adminUrl(actor, "/admin/students")}`,
        );
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر حفظ بيانات الطالب"));
      }
    },
  );
}
