import { db } from "@/lib/db";
import { CANONICAL_STAGES, groupByStage } from "@/lib/stageGrouping";
import type { McpServer } from "@modelcontextprotocol/server";

export function registerPlatformResources(server: McpServer) {
  server.registerResource(
    "curriculum-tree",
    "platform://curriculum-tree",
    {
      title: "Platform Curriculum Tree",
      description:
        "Live JSON snapshot of all Stages, Grades, Units, and Lessons with IDs and ordering.",
      mimeType: "application/json",
    },
    async (uri) => {
      const grades = await db.grade.findMany({
        orderBy: { order: "asc" },
        include: {
          units: {
            orderBy: { order: "asc" },
            include: {
              lessons: { orderBy: { order: "asc" } },
            },
          },
        },
      });

      const grouped = groupByStage(grades, (g) => g.stage);
      const payload = {
        canonicalStages: [...CANONICAL_STAGES],
        stages: grouped.map((group) => ({
          stage: group.stage,
          grades: group.items.map((g) => ({
            id: g.id,
            name: g.name,
            slug: g.slug,
            order: g.order,
            units: g.units.map((u) => ({
              id: u.id,
              name: u.name,
              slug: u.slug,
              order: u.order,
              lessons: u.lessons.map((l) => ({
                id: l.id,
                name: l.name,
                order: l.order,
              })),
            })),
          })),
        })),
      };

      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(payload, null, 2),
          },
        ],
      };
    },
  );

  server.registerResource(
    "platform-conventions",
    "platform://conventions",
    {
      title: "Platform Authoring Conventions & Safety Rules",
      description:
        "Canonical stages, category types, timezone rules, rich-text HTML subset, and MCP safety guardrails.",
      mimeType: "application/json",
    },
    async (uri) => {
      const conventions = {
        language: "Arabic (RTL) for UI and explanations; English for subject content and slugs",
        timezone: "Africa/Cairo (Egypt time); scheduling tools accept 'YYYY-MM-DDTHH:mm' in Egypt time or ISO UTC",
        canonicalStages: [...CANONICAL_STAGES],
        categoryTypes: ["LESSON", "UNIT_EXERCISE", "EXAM", "OTHER"],
        allowedRichTextTags: ["strong", "em", "u", "mark", "br"],
        questionTypes: [
          "SINGLE_CHOICE",
          "MULTIPLE_CHOICE",
          "SHORT_ANSWER",
          "ESSAY",
        ],
        answerTypes: ["YOUTUBE", "EXTERNAL_LINK", "PDF", "IMAGE"],
        safetyGuardrails: [
          "All new Quizzes and Study Answers are created as DRAFT; publishing requires an explicit publish tool call.",
          "Destructive DELETE tools are disabled over MCP to protect cascade-linked curriculum and student records; use is_visible=false or DRAFT instead.",
          "Editing sections/questions of a Quiz with existing student attempts is blocked over MCP; direct the teacher to the Admin UI edit/regrade page.",
          "Quiz analytics omit student and parent phone numbers by default.",
        ],
      };

      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(conventions, null, 2),
          },
        ],
      };
    },
  );
}
