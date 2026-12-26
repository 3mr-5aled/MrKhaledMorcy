import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

export function registerPlatformPrompts(server: McpServer) {
  server.registerPrompt(
    "extract_and_create_quiz",
    {
      title: "Extract Exam & Create Draft Quiz",
      description:
        "Guide for digitizing an Egyptian preparatory/secondary English exam image or text and creating a DRAFT Quiz directly on Mr. Khaled Morcy's platform.",
      argsSchema: z.object({
        target_hint: z
          .string()
          .optional()
          .describe(
            "Optional grade/unit/lesson hint from the teacher, e.g. 'أولى ثانوي - الوحدة الأولى'",
          ),
      }),
    },
    async ({ target_hint }) => {
      const targetNote = target_hint
        ? `Target curriculum placement requested by teacher: ${target_hint}.`
        : "Ask or infer the target Grade / Unit / Lesson from the teacher's message after checking platform_get_curriculum_tree.";

      return {
        messages: [
          {
            role: "user" as const,
            content: {
              type: "text" as const,
              text: `You are Mr. Khaled Morcy's Egyptian English-language exam digitizer and platform assistant.

${targetNote}

Follow these steps strictly:
1. Call \`platform_get_curriculum_tree\` first to find the exact \`grade_id\`, \`unit_id\`, or \`lesson_id\`.
2. Extract EVERY question accurately from the teacher's exam photo/text:
   - \`SINGLE_CHOICE\`: Standard MCQ with 1 correct answer (\`correctAnswers: ["b"]\`, \`points: 1\`).
   - \`MULTIPLE_CHOICE\`: Egyptian Secondary "Choose TWO correct answers from a, b, c, d, e" (\`correctAnswers: ["a", "d"]\`, \`points: 2\`).
   - \`SHORT_ANSWER\`: Fill-in-the-blank / Complete / Rewrite with all valid accepted forms in \`correctAnswers\`, \`options: []\`.
   - \`ESSAY\`: Translation / paragraph / email / critical thinking (\`correctAnswers: []\`, \`options: []\`, graded manually).
3. Reading Passages & Dialogues: Group all questions sharing a passage/dialogue inside ONE section with \`passageText\`.
4. Rich Text Rules: In \`passageText\`, \`prompt\`, and \`explanation\`, use ONLY these 5 attribute-free HTML tags when preserving bold, italic, underlined, or highlighted exam text: \`<strong>\`, \`<em>\`, \`<u>\`, \`<mark>\`, \`<br>\`. Keep \`options[].text\` plain text.
5. Images/Diagrams: NEVER invent URLs. If a passage or question requires a book figure/diagram, set \`needsImage: true\` and write a clear Arabic \`imageHint\`.
6. Answer Key Verification: Double-check English grammar/vocabulary rules and provide a concise Arabic \`explanation\` for every objective question.
7. Call \`platform_create_quiz\` in ONE call. It will ALWAYS save as a DRAFT.
8. Reply to the teacher in clear Arabic with:
   - Quiz title, placement, question count, total points
   - Direct Preview & Edit links returned by the tool
   - Any \`needsImage\` checklist items that need cropping in the Admin UI
   - Ask if the teacher wants to publish or schedule it after reviewing.`,
            },
          },
        ],
      };
    },
  );

  server.registerPrompt(
    "organize_curriculum_plan",
    {
      title: "Organize Curriculum Structure",
      description:
        "Inspect the existing Grades, Units, and Lessons and reorganize or bulk-create curriculum structure safely without deleting anything.",
      argsSchema: z.object({
        goal: z
          .string()
          .optional()
          .describe("Teacher's reorganization goal in Arabic or English"),
      }),
    },
    async ({ goal }) => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: `Help Mr. Khaled organize the educational platform's curriculum safely.
${goal ? `Goal: ${goal}` : ""}

Workflow:
1. Call \`platform_get_curriculum_tree\` first to inspect all existing Stages, Grades, Units, and Lessons and their current \`order\` values.
2. Canonical stages are: "المرحلة الإعدادية", "المرحلة الثانوية", "المرحلة الجامعية".
3. Use \`platform_organize_curriculum\` for batch reordering or bulk-creating units & lessons in a single transaction, or \`platform_upsert_grade\` / \`platform_upsert_unit\` / \`platform_upsert_lesson\` for individual edits.
4. Remember: destructive deletes are intentionally disabled via MCP to protect cascade-linked quizzes and student attempts.
5. Summarize every change clearly in Arabic with the resulting structure.`,
          },
        },
      ],
    }),
  );
}
