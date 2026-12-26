import { logActivity } from "@/lib/activity";
import { db } from "@/lib/db";
import type { McpActor } from "@/lib/mcpOAuth";
import {
  adminUrl,
  CHARACTER_LIMIT,
  generateSlug,
  mapPrismaToolError,
  mcpError,
  mcpJson,
  mcpText,
} from "@/lib/mcp/helpers";
import { CANONICAL_STAGES, groupByStage } from "@/lib/stageGrouping";
import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

export function registerCurriculumTools(server: McpServer, actor: McpActor) {
  server.registerTool(
    "platform_get_curriculum_tree",
    {
      title: "Get Curriculum Tree",
      description: `Fetch the full educational curriculum hierarchy (Stage -> Grade -> Unit -> Lesson) with IDs, ordering, and counts of answers and quizzes.

Always call this tool FIRST before creating quizzes, study answers, live sessions, honor roll students, or reorganizing curriculum items so you have exact Grade/Unit/Lesson IDs.`,
      inputSchema: z.strictObject({
        grade_id: z
          .string()
          .min(1)
          .max(64)
          .optional()
          .describe("Optional Grade ID to fetch only one grade's subtree"),
        response_format: z
          .enum(["markdown", "json"])
          .default("markdown")
          .describe("'markdown' for readable summary or 'json' for structured IDs"),
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ grade_id, response_format }) => {
      try {
        const grades = await db.grade.findMany({
          where: grade_id ? { id: grade_id } : undefined,
          orderBy: { order: "asc" },
          include: {
            _count: {
              select: {
                units: true,
                answers: true,
                quizzes: true,
                students: true,
                liveSessions: true,
              },
            },
            units: {
              orderBy: { order: "asc" },
              include: {
                _count: { select: { lessons: true, answers: true, quizzes: true } },
                lessons: {
                  orderBy: { order: "asc" },
                  include: {
                    _count: { select: { answers: true, quizzes: true } },
                  },
                },
              },
            },
          },
        });

        if (grade_id && grades.length === 0) {
          return mcpError(
            `لم يتم العثور على المرحلة بالمعرف '${grade_id}'. استدعِ platform_get_curriculum_tree بدون grade_id لعرض كل المراحل.`,
          );
        }

        const grouped = groupByStage(grades, (g) => g.stage);
        const payload = {
          canonical_stages: [...CANONICAL_STAGES],
          total_grades: grades.length,
          stages: grouped.map((group) => ({
            stage: group.stage,
            grades: group.items.map((g) => ({
              id: g.id,
              name: g.name,
              slug: g.slug,
              stage: g.stage,
              color: g.color,
              order: g.order,
              counts: g._count,
              units: g.units.map((u) => ({
                id: u.id,
                name: u.name,
                slug: u.slug,
                order: u.order,
                counts: u._count,
                lessons: u.lessons.map((l) => ({
                  id: l.id,
                  name: l.name,
                  order: l.order,
                  counts: l._count,
                })),
              })),
            })),
          })),
        };

        if (response_format === "json") {
          const text = JSON.stringify(payload, null, 2);
          if (text.length > CHARACTER_LIMIT && !grade_id) {
            return mcpError(
              "شجرة المنهج كبيرة جداً بصيغة JSON. مرّر grade_id لتصفية مرحلة واحدة أو استخدم response_format='markdown'.",
            );
          }
          return mcpJson(payload, text);
        }

        if (grades.length === 0) {
          return mcpText(
            "لا توجد مراحل دراسية مضافة بعد. يمكنك إنشاء مرحلة جديدة باستخدام platform_upsert_grade.",
          );
        }

        const lines: string[] = [
          `# هيكل المنهج الدراسي (${grades.length} صف)`,
          "",
        ];
        for (const group of grouped) {
          lines.push(`## ${group.stage}`);
          for (const g of group.items) {
            lines.push(
              `- **${g.name}** (ID: \`${g.id}\`, slug: \`${g.slug}\`, ترتيب: ${g.order}) — ${g._count.units} وحدة | ${g._count.quizzes} اختبار | ${g._count.answers} إجابة`,
            );
            for (const u of g.units) {
              lines.push(
                `  - **${u.name}** (ID: \`${u.id}\`, slug: \`${u.slug}\`, ترتيب: ${u.order}) — ${u._count.lessons} درس | ${u._count.quizzes} اختبار | ${u._count.answers} إجابة`,
              );
              for (const l of u.lessons) {
                lines.push(
                  `    - ${l.name} (ID: \`${l.id}\`, ترتيب: ${l.order}) — ${l._count.quizzes} اختبار | ${l._count.answers} إجابة`,
                );
              }
            }
          }
          lines.push("");
        }

        const md = lines.join("\n").slice(0, CHARACTER_LIMIT);
        return mcpText(md);
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر جلب هيكل المنهج"));
      }
    },
  );

  server.registerTool(
    "platform_upsert_grade",
    {
      title: "Create or Update Grade",
      description: `Create a new Grade (الصف الدراسي) or update an existing one when 'id' is provided.
Canonical stages: "المرحلة الإعدادية", "المرحلة الثانوية", "المرحلة الجامعية".
Does NOT delete grades.`,
      inputSchema: z.strictObject({
        id: z
          .string()
          .min(1)
          .max(64)
          .optional()
          .describe("Provide existing Grade ID to update; omit to create a new Grade"),
        name: z
          .string()
          .min(1)
          .max(120)
          .describe("Arabic grade name, e.g. 'أولى ثانوي' or 'ثالثة إعدادي'"),
        stage: z
          .string()
          .min(1)
          .max(120)
          .describe("Educational stage, e.g. 'المرحلة الإعدادية' or 'المرحلة الثانوية'"),
        slug: z
          .string()
          .min(1)
          .max(120)
          .optional()
          .describe("URL slug (e.g. 'sec-1', 'prep-3'). Auto-generated from name if omitted on create."),
        color: z
          .string()
          .max(32)
          .optional()
          .nullable()
          .describe("Optional hex color for UI badge, e.g. '#1B9AAA'"),
        order: z
          .number()
          .int()
          .min(0)
          .max(1000)
          .optional()
          .describe("Display sort order (0-based)"),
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
        if (args.id) {
          const existing = await db.grade.findUnique({ where: { id: args.id } });
          if (!existing) {
            return mcpError(
              `الصف الدراسي '${args.id}' غير موجود. استدعِ platform_get_curriculum_tree لمعرفة المعرفات الصحيحة.`,
            );
          }

          const updated = await db.grade.update({
            where: { id: args.id },
            data: {
              name: args.name.trim(),
              stage: args.stage.trim(),
              ...(args.slug !== undefined ? { slug: args.slug.trim() } : {}),
              ...(args.color !== undefined ? { color: args.color } : {}),
              ...(args.order !== undefined ? { order: args.order } : {}),
            },
          });

          await logActivity({
            action: "UPDATE",
            entityType: "grade",
            entityId: updated.id,
            entityName: updated.name,
            userId: actor.userId,
          });

          return mcpJson(
            {
              action: "updated",
              grade: updated,
              admin_url: adminUrl(actor, "/admin/grades"),
            },
            `تم تحديث الصف الدراسي **${updated.name}** (ID: \`${updated.id}\`, المرحلة: ${updated.stage}, الترتيب: ${updated.order}).\nرابط الإدارة: ${adminUrl(actor, "/admin/grades")}`,
          );
        }

        const slug = args.slug?.trim() || generateSlug(args.name, "grade");
        const created = await db.grade.create({
          data: {
            name: args.name.trim(),
            stage: args.stage.trim(),
            slug,
            color: args.color ?? null,
            order: args.order ?? 0,
          },
        });

        await logActivity({
          action: "CREATE",
          entityType: "grade",
          entityId: created.id,
          entityName: created.name,
          userId: actor.userId,
        });

        return mcpJson(
          {
            action: "created",
            grade: created,
            admin_url: adminUrl(actor, "/admin/grades"),
          },
          `تم إنشاء الصف الدراسي **${created.name}** (ID: \`${created.id}\`, slug: \`${created.slug}\`, المرحلة: ${created.stage}).\nرابط الإدارة: ${adminUrl(actor, "/admin/grades")}`,
        );
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر حفظ الصف الدراسي"));
      }
    },
  );

  server.registerTool(
    "platform_upsert_unit",
    {
      title: "Create or Update Unit",
      description: `Create a new Unit (وحدة دراسية) inside a Grade, or update an existing Unit when 'id' is provided.
Use platform_get_curriculum_tree first to obtain a valid grade_id.`,
      inputSchema: z.strictObject({
        id: z
          .string()
          .min(1)
          .max(64)
          .optional()
          .describe("Provide existing Unit ID to update; omit to create"),
        grade_id: z
          .string()
          .min(1)
          .max(64)
          .describe("Parent Grade ID"),
        name: z
          .string()
          .min(1)
          .max(200)
          .describe("Unit name, e.g. 'Unit 1' or 'الوحدة الأولى'"),
        slug: z
          .string()
          .min(1)
          .max(200)
          .optional()
          .describe("Slug unique within the grade (auto-generated if omitted on create)"),
        order: z
          .number()
          .int()
          .min(0)
          .max(1000)
          .optional()
          .describe("Sort order within the grade (0-based)"),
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

        if (args.id) {
          const existing = await db.unit.findUnique({ where: { id: args.id } });
          if (!existing) {
            return mcpError(`الوحدة '${args.id}' غير موجودة.`);
          }

          const updated = await db.unit.update({
            where: { id: args.id },
            data: {
              name: args.name.trim(),
              gradeId: args.grade_id,
              ...(args.slug !== undefined ? { slug: args.slug.trim() } : {}),
              ...(args.order !== undefined ? { order: args.order } : {}),
            },
            include: { grade: true },
          });

          await logActivity({
            action: "UPDATE",
            entityType: "unit",
            entityId: updated.id,
            entityName: updated.name,
            userId: actor.userId,
          });

          return mcpJson(
            { action: "updated", unit: updated, admin_url: adminUrl(actor, "/admin/units") },
            `تم تحديث الوحدة **${updated.name}** (ID: \`${updated.id}\`) في **${updated.grade.name}**.`,
          );
        }

        const slug = args.slug?.trim() || generateSlug(args.name, "unit");
        const duplicate = await db.unit.findUnique({
          where: { gradeId_slug: { gradeId: args.grade_id, slug } },
        });
        if (duplicate) {
          return mcpError(
            `توجد وحدة بنفس الـ slug ('${slug}') في ${grade.name} بالفعل (ID: ${duplicate.id}). مرّر id لتحديثها أو اختر slug مختلف.`,
          );
        }

        const created = await db.unit.create({
          data: {
            name: args.name.trim(),
            slug,
            gradeId: args.grade_id,
            order: args.order ?? 0,
          },
          include: { grade: true },
        });

        await logActivity({
          action: "CREATE",
          entityType: "unit",
          entityId: created.id,
          entityName: created.name,
          userId: actor.userId,
        });

        return mcpJson(
          { action: "created", unit: created, admin_url: adminUrl(actor, "/admin/units") },
          `تم إنشاء الوحدة **${created.name}** (ID: \`${created.id}\`) داخل **${created.grade.name}**.`,
        );
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر حفظ الوحدة"));
      }
    },
  );

  server.registerTool(
    "platform_upsert_lesson",
    {
      title: "Create or Update Lesson",
      description: `Create a new Lesson (درس) inside a Unit, or update an existing Lesson when 'id' is provided.
Use platform_get_curriculum_tree first to obtain a valid unit_id.`,
      inputSchema: z.strictObject({
        id: z
          .string()
          .min(1)
          .max(64)
          .optional()
          .describe("Provide existing Lesson ID to update; omit to create"),
        unit_id: z
          .string()
          .min(1)
          .max(64)
          .describe("Parent Unit ID"),
        name: z
          .string()
          .min(1)
          .max(200)
          .describe("Lesson name, e.g. 'Lesson 1 & 2'"),
        order: z
          .number()
          .int()
          .min(0)
          .max(1000)
          .optional()
          .describe("Sort order within the unit (0-based)"),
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
        const unit = await db.unit.findUnique({
          where: { id: args.unit_id },
          include: { grade: true },
        });
        if (!unit) {
          return mcpError(
            `الوحدة '${args.unit_id}' غير موجودة. استدعِ platform_get_curriculum_tree أولاً.`,
          );
        }

        if (args.id) {
          const existing = await db.lesson.findUnique({ where: { id: args.id } });
          if (!existing) {
            return mcpError(`الدرس '${args.id}' غير موجود.`);
          }

          const updated = await db.lesson.update({
            where: { id: args.id },
            data: {
              name: args.name.trim(),
              unitId: args.unit_id,
              ...(args.order !== undefined ? { order: args.order } : {}),
            },
            include: { unit: { include: { grade: true } } },
          });

          await logActivity({
            action: "UPDATE",
            entityType: "lesson",
            entityId: updated.id,
            entityName: updated.name,
            userId: actor.userId,
          });

          return mcpJson(
            {
              action: "updated",
              lesson: updated,
              admin_url: adminUrl(actor, "/admin/lessons"),
            },
            `تم تحديث الدرس **${updated.name}** (ID: \`${updated.id}\`) في ${updated.unit.grade.name} ← ${updated.unit.name}.`,
          );
        }

        const created = await db.lesson.create({
          data: {
            name: args.name.trim(),
            unitId: args.unit_id,
            order: args.order ?? 0,
          },
          include: { unit: { include: { grade: true } } },
        });

        await logActivity({
          action: "CREATE",
          entityType: "lesson",
          entityId: created.id,
          entityName: created.name,
          userId: actor.userId,
        });

        return mcpJson(
          {
            action: "created",
            lesson: created,
            admin_url: adminUrl(actor, "/admin/lessons"),
          },
          `تم إنشاء الدرس **${created.name}** (ID: \`${created.id}\`) داخل ${created.unit.grade.name} ← ${created.unit.name}.`,
        );
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر حفظ الدرس"));
      }
    },
  );

  server.registerTool(
    "platform_organize_curriculum",
    {
      title: "Organize Curriculum (Batch Reorder & Bulk Create)",
      description: `Batch workflow tool to organize curriculum in a single transaction:
1. Reorder existing grades, units, and/or lessons by updating their 'order' values.
2. Bulk-create units (and nested lessons) under an existing grade (skips units whose slug already exists in that grade and reuses them for adding lessons).

Use this when the teacher asks to reorder stages/grades/units or set up multiple units & lessons at once.`,
      inputSchema: z.strictObject({
        grade_orders: z
          .array(
            z.strictObject({
              id: z.string().min(1).max(64),
              order: z.number().int().min(0).max(1000),
              stage: z.string().min(1).max(120).optional(),
            }),
          )
          .max(50)
          .optional()
          .describe("Batch update order (and optionally stage) of existing grades"),
        unit_orders: z
          .array(
            z.strictObject({
              id: z.string().min(1).max(64),
              order: z.number().int().min(0).max(1000),
            }),
          )
          .max(100)
          .optional()
          .describe("Batch update order of existing units"),
        lesson_orders: z
          .array(
            z.strictObject({
              id: z.string().min(1).max(64),
              order: z.number().int().min(0).max(1000),
            }),
          )
          .max(200)
          .optional()
          .describe("Batch update order of existing lessons"),
        create_units_for_grade: z
          .strictObject({
            grade_id: z.string().min(1).max(64).describe("Target existing Grade ID"),
            units: z
              .array(
                z.strictObject({
                  name: z.string().min(1).max(200),
                  slug: z.string().min(1).max(200).optional(),
                  order: z.number().int().min(0).max(1000).optional(),
                  lessons: z
                    .array(
                      z.strictObject({
                        name: z.string().min(1).max(200),
                        order: z.number().int().min(0).max(1000).optional(),
                      }),
                    )
                    .max(50)
                    .optional()
                    .default([]),
                }),
              )
              .min(1)
              .max(30),
          })
          .optional()
          .describe("Bulk-create units and nested lessons inside one existing Grade"),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (args) => {
      if (
        !args.grade_orders?.length &&
        !args.unit_orders?.length &&
        !args.lesson_orders?.length &&
        !args.create_units_for_grade
      ) {
        return mcpError(
          "يجب تمرير عملية واحدة على الأقل (grade_orders أو unit_orders أو lesson_orders أو create_units_for_grade).",
        );
      }

      try {
        const summary = await db.$transaction(
          async (tx) => {
            let gradesUpdated = 0;
            let unitsUpdated = 0;
            let lessonsUpdated = 0;
            const createdUnits: Array<{ id: string; name: string; slug: string; reused: boolean }> = [];
            const createdLessons: Array<{ id: string; name: string; unitId: string }> = [];

            if (args.grade_orders?.length) {
              for (const item of args.grade_orders) {
                await tx.grade.update({
                  where: { id: item.id },
                  data: {
                    order: item.order,
                    ...(item.stage ? { stage: item.stage.trim() } : {}),
                  },
                });
                gradesUpdated += 1;
              }
            }

            if (args.unit_orders?.length) {
              for (const item of args.unit_orders) {
                await tx.unit.update({
                  where: { id: item.id },
                  data: { order: item.order },
                });
                unitsUpdated += 1;
              }
            }

            if (args.lesson_orders?.length) {
              for (const item of args.lesson_orders) {
                await tx.lesson.update({
                  where: { id: item.id },
                  data: { order: item.order },
                });
                lessonsUpdated += 1;
              }
            }

            if (args.create_units_for_grade) {
              const targetGrade = await tx.grade.findUnique({
                where: { id: args.create_units_for_grade.grade_id },
              });
              if (!targetGrade) {
                throw new Error(
                  `الصف الدراسي '${args.create_units_for_grade.grade_id}' غير موجود.`,
                );
              }

              for (let uIdx = 0; uIdx < args.create_units_for_grade.units.length; uIdx++) {
                const uInput = args.create_units_for_grade.units[uIdx];
                const slug = uInput.slug?.trim() || generateSlug(uInput.name, "unit");

                let unitRecord = await tx.unit.findUnique({
                  where: { gradeId_slug: { gradeId: targetGrade.id, slug } },
                });
                let reused = true;
                if (!unitRecord) {
                  reused = false;
                  unitRecord = await tx.unit.create({
                    data: {
                      gradeId: targetGrade.id,
                      name: uInput.name.trim(),
                      slug,
                      order: uInput.order ?? uIdx,
                    },
                  });
                }
                createdUnits.push({
                  id: unitRecord.id,
                  name: unitRecord.name,
                  slug: unitRecord.slug,
                  reused,
                });

                if (uInput.lessons.length > 0) {
                  const existingLessonNames = new Set(
                    (
                      await tx.lesson.findMany({
                        where: { unitId: unitRecord.id },
                        select: { name: true },
                      })
                    ).map((l) => l.name.trim().toLowerCase()),
                  );

                  for (let lIdx = 0; lIdx < uInput.lessons.length; lIdx++) {
                    const lInput = uInput.lessons[lIdx];
                    const cleanName = lInput.name.trim();
                    if (existingLessonNames.has(cleanName.toLowerCase())) {
                      continue;
                    }
                    const createdLesson = await tx.lesson.create({
                      data: {
                        unitId: unitRecord.id,
                        name: cleanName,
                        order: lInput.order ?? lIdx,
                      },
                    });
                    existingLessonNames.add(cleanName.toLowerCase());
                    createdLessons.push({
                      id: createdLesson.id,
                      name: createdLesson.name,
                      unitId: unitRecord.id,
                    });
                  }
                }
              }
            }

            return {
              grades_updated: gradesUpdated,
              units_updated: unitsUpdated,
              lessons_updated: lessonsUpdated,
              units_processed: createdUnits,
              lessons_created: createdLessons,
            };
          },
          { timeout: 20_000 },
        );

        await logActivity({
          action: "UPDATE",
          entityType: "grade",
          entityName: `تنظيم المنهج (${summary.grades_updated} صف، ${summary.units_updated + summary.units_processed.length} وحدة، ${summary.lessons_updated + summary.lessons_created.length} درس)`,
          userId: actor.userId,
        });

        const newUnitsCount = summary.units_processed.filter((u) => !u.reused).length;
        const lines = [
          "تم تنظيم المنهج بنجاح:",
          `- صفوف تم تحديث ترتيبها: ${summary.grades_updated}`,
          `- وحدات تم تحديث ترتيبها: ${summary.units_updated}`,
          `- دروس تم تحديث ترتيبها: ${summary.lessons_updated}`,
          `- وحدات جديدة أُنشئت: ${newUnitsCount} (وإعادة استخدام ${summary.units_processed.length - newUnitsCount})`,
          `- دروس جديدة أُنشئت: ${summary.lessons_created.length}`,
          `رابط المراحل: ${adminUrl(actor, "/admin/grades")}`,
        ];

        return mcpJson(summary, lines.join("\n"));
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر تنظيم المنهج"));
      }
    },
  );
}
