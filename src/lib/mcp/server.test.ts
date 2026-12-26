import type { McpActor } from "@/lib/mcpOAuth";
import { CHARACTER_LIMIT, formatPaginatedResult } from "@/lib/mcp/helpers";
import { createPlatformMcpServer } from "@/lib/mcp/server";
import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockLogActivity = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockInvalidateCache = vi.hoisted(() => vi.fn().mockReturnValue([]));

const mockDb = vi.hoisted(() => ({
  grade: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  unit: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  lesson: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  quiz: {
    count: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  quizSection: {
    create: vi.fn(),
    findMany: vi.fn(),
    deleteMany: vi.fn(),
    update: vi.fn(),
  },
  quizQuestion: {
    createMany: vi.fn(),
    deleteMany: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
  },
  answer: {
    count: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  file: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
  student: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  liveSession: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  sessionCode: {
    findMany: vi.fn(),
    createMany: vi.fn(),
    updateMany: vi.fn(),
  },
  quizParticipant: {
    findMany: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: mockDb }));
vi.mock("@/lib/activity", () => ({ logActivity: mockLogActivity }));
vi.mock("@/lib/publicQuizCache", () => ({
  invalidateQuizPublicCache: mockInvalidateCache,
}));

const TEST_ACTOR: McpActor = {
  userId: "admin-khaled-1",
  email: "khaled@mrkhaledmorcy.com",
  name: "مستر خالد مرسي",
  role: "SUPER_ADMIN",
  connectionId: "conn-1",
  connectionName: "Google Gemini",
  scope: "mcp:admin",
  origin: "https://mr-khaled-morcy.vercel.app",
};

async function createConnectedClient() {
  const server = createPlatformMcpServer(TEST_ACTOR);
  const client = new Client({ name: "vitest-mcp-client", version: "1.0.0" });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);
  return {
    client,
    close: async () => {
      await client.close();
      await server.close();
    },
  };
}

describe("Platform Admin MCP Server", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.$transaction.mockImplementation(
      async (fn: (tx: typeof mockDb) => Promise<unknown>) => fn(mockDb),
    );
  });

  it("registers all 22 tools, 2 prompts, 2 resources, server icons, and exposes ZERO destructive delete tools", async () => {
    const { client, close } = await createConnectedClient();
    try {
      const serverInfo = client.getServerVersion();
      expect(serverInfo?.title).toBe("منصة مستر خالد مرسي");
      expect(serverInfo?.websiteUrl).toBe("https://mr-khaled-morcy.vercel.app");
      expect(serverInfo?.icons?.[0]?.src).toBe(
        "https://mr-khaled-morcy.vercel.app/images/brand-logo-app.png",
      );

      const [{ tools }, { prompts }, { resources }] = await Promise.all([
        client.listTools(),
        client.listPrompts(),
        client.listResources(),
      ]);

      expect(tools).toHaveLength(22);
      expect(prompts.map((p) => p.name).sort()).toEqual([
        "extract_and_create_quiz",
        "organize_curriculum_plan",
      ]);
      expect(resources.map((r) => r.uri).sort()).toEqual([
        "platform://conventions",
        "platform://curriculum-tree",
      ]);

      for (const tool of tools) {
        expect(tool.name).toMatch(/^platform_/);
        expect(tool.name).not.toContain("delete");
        expect(tool.annotations?.destructiveHint).toBe(false);
      }
    } finally {
      await close();
    }
  });

  it("platform_create_quiz always creates DRAFT, sanitizes rich text, flags needsImage, and logs activity", async () => {
    mockDb.unit.findUnique.mockResolvedValue({ gradeId: "grade-sec-1" });
    mockDb.quiz.create.mockResolvedValue({ id: "quiz-1" });
    mockDb.quizSection.create.mockResolvedValue({ id: "sec-1" });
    mockDb.quizQuestion.createMany.mockResolvedValue({ count: 1 });
    mockDb.quiz.findUniqueOrThrow.mockResolvedValue({
      id: "quiz-1",
      title: "اختبار الوحدة الأولى",
      status: "DRAFT",
      totalPoints: 2,
      sections: [
        {
          id: "sec-1",
          title: "Choose",
          needsImage: false,
          imageHint: null,
          questions: [
            {
              id: "q-1",
              prompt: "Choose <strong><u>ancient</u></strong>",
              needsImage: true,
              imageHint: "صورة الشكل البياني للسؤال 1",
            },
          ],
        },
      ],
      _count: { questions: 1 },
    });

    const { client, close } = await createConnectedClient();
    try {
      const res = await client.callTool({
        name: "platform_create_quiz",
        arguments: {
          title: "اختبار الوحدة الأولى",
          unit_id: "unit-1",
          category_type: "UNIT_EXERCISE",
          sections: [
            {
              title: "Choose",
              questions: [
                {
                  type: "MULTIPLE_CHOICE",
                  prompt:
                    '<script>alert(1)</script>Choose <strong onclick="x()"><u>ancient</u></strong>',
                  points: 2,
                  options: [
                    { id: "a", text: "very old" },
                    { id: "b", text: "modern" },
                    { id: "c", text: "antique" },
                  ],
                  correctAnswers: ["a", "c"],
                  needsImage: true,
                  imageHint: "صورة الشكل البياني للسؤال 1",
                },
              ],
            },
          ],
        },
      });

      expect(res.isError).toBeFalsy();
      const createdArg = mockDb.quiz.create.mock.calls[0][0].data;
      expect(createdArg.status).toBe("DRAFT");
      expect(createdArg.publishAt).toBeNull();
      expect(createdArg.gradeId).toBe("grade-sec-1");

      const insertedQuestion =
        mockDb.quizQuestion.createMany.mock.calls[0][0].data[0];
      expect(insertedQuestion.prompt).toBe(
        "Choose <strong><u>ancient</u></strong>",
      );
      expect(insertedQuestion.prompt).not.toContain("<script");

      expect(mockInvalidateCache).toHaveBeenCalledWith("quiz-1");
      expect(mockLogActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "CREATE",
          entityType: "quiz",
          entityId: "quiz-1",
          userId: TEST_ACTOR.userId,
        }),
      );

      const structured = res.structuredContent as {
        status: string;
        previewUrl: string;
        needsImageChecklist: string[];
      };
      expect(structured.status).toBe("DRAFT");
      expect(structured.previewUrl).toBe(
        "https://mr-khaled-morcy.vercel.app/admin/quizzes/quiz-1/preview",
      );
      expect(structured.needsImageChecklist).toHaveLength(1);
    } finally {
      await close();
    }
  });

  it("platform_update_quiz blocks editing sections when student attempts already exist", async () => {
    mockDb.quiz.findUnique.mockResolvedValue({
      id: "quiz-attempted",
      title: "امتحان الشهر",
      mode: "NATIVE",
      status: "PUBLISHED",
      lessonId: null,
      unitId: "u1",
      gradeId: "g1",
      questions: [],
      _count: { attempts: 14 },
    });

    const { client, close } = await createConnectedClient();
    try {
      const blocked = await client.callTool({
        name: "platform_update_quiz",
        arguments: {
          quiz_id: "quiz-attempted",
          sections: [
            {
              title: "New",
              questions: [
                {
                  type: "ESSAY",
                  prompt: "Write a paragraph",
                  points: 5,
                },
              ],
            },
          ],
        },
      });

      expect(blocked.isError).toBe(true);
      const text = (blocked.content as Array<{ text: string }>)[0].text;
      expect(text).toContain("14");
      expect(text).toContain("/admin/quizzes/quiz-attempted/edit");
      expect(mockDb.quiz.update).not.toHaveBeenCalled();
    } finally {
      await close();
    }
  });

  it("platform_set_quiz_publish_state rejects publishing an empty quiz", async () => {
    mockDb.quiz.findUnique.mockResolvedValue({
      id: "quiz-empty",
      title: "اختبار فارغ",
      mode: "NATIVE",
      status: "DRAFT",
      publishAt: null,
      questions: [],
    });

    const { client, close } = await createConnectedClient();
    try {
      const res = await client.callTool({
        name: "platform_set_quiz_publish_state",
        arguments: {
          quiz_id: "quiz-empty",
          status: "PUBLISHED",
        },
      });
      expect(res.isError).toBe(true);
      expect(mockDb.quiz.update).not.toHaveBeenCalled();
    } finally {
      await close();
    }
  });

  it("platform_create_answer always creates DRAFT and rejects unknown status fields", async () => {
    mockDb.lesson.findUnique.mockResolvedValue({
      unitId: "u1",
      unit: { gradeId: "g1" },
    });
    mockDb.answer.create.mockResolvedValue({
      id: "ans-1",
      title: "شرح الدرس الأول",
      type: "YOUTUBE",
      status: "DRAFT",
    });

    const { client, close } = await createConnectedClient();
    try {
      // Strict schema rejects attempts to inject status="PUBLISHED"
      const rejected = await client.callTool({
        name: "platform_create_answer",
        arguments: {
          title: "شرح الدرس الأول",
          type: "YOUTUBE",
          url: "https://www.youtube.com/watch?v=abc",
          lesson_id: "l1",
          category_type: "LESSON",
          status: "PUBLISHED",
        },
      });
      expect(rejected.isError).toBe(true);

      const ok = await client.callTool({
        name: "platform_create_answer",
        arguments: {
          title: "شرح الدرس الأول",
          type: "YOUTUBE",
          url: "https://www.youtube.com/watch?v=abc",
          lesson_id: "l1",
          category_type: "LESSON",
        },
      });
      expect(ok.isError).toBeFalsy();
      expect(mockDb.answer.create.mock.calls[0][0].data.status).toBe("DRAFT");
    } finally {
      await close();
    }
  });

  it("platform_get_quiz_analytics masks student & parent phone numbers (PII)", async () => {
    mockDb.quiz.findUnique.mockResolvedValue({
      id: "quiz-stats",
      title: "اختبار الجرامر",
      status: "PUBLISHED",
      totalPoints: 10,
      questions: [
        { id: "q1", prompt: "Q1 prompt", type: "SINGLE_CHOICE", points: 10 },
      ],
      attempts: [
        {
          id: "att-1",
          attemptNumber: 1,
          participantId: "p-1",
          totalScore: 9,
          maxScore: 10,
          percentage: 90,
          gradingStatus: "AUTO_GRADED",
          submittedAt: new Date("2026-12-26T10:00:00Z"),
          participant: {
            id: "p-1",
            name: "أحمد محمد",
            phone: "01012345678",
            parentPhone: "01198765432",
          },
          answers: [{ questionId: "q1", isCorrect: true, pointsAwarded: 9, maxPoints: 10 }],
        },
      ],
    });

    const { client, close } = await createConnectedClient();
    try {
      const res = await client.callTool({
        name: "platform_get_quiz_analytics",
        arguments: {
          quiz_id: "quiz-stats",
          response_format: "json",
        },
      });

      expect(res.isError).toBeFalsy();
      const rawText = (res.content as Array<{ text: string }>)[0].text;
      expect(rawText).toContain("أحمد محمد");
      expect(rawText).not.toContain("01012345678");
      expect(rawText).not.toContain("01198765432");
      expect(rawText).not.toContain("parentPhone");
    } finally {
      await close();
    }
  });

  it("formatPaginatedResult trims items to stay below CHARACTER_LIMIT with exact next_offset", () => {
    const hugeItems = Array.from({ length: 40 }, (_, idx) => ({
      id: `item-${idx}`,
      payload: "x".repeat(1500),
    }));
    const result = formatPaginatedResult({
      items: hugeItems,
      total: 40,
      offset: 0,
      responseFormat: "json",
      renderMarkdown: () => "",
    });
    expect(result.content[0].text.length).toBeLessThanOrEqual(CHARACTER_LIMIT);
    const page = result.structuredContent as {
      count: number;
      has_more: boolean;
      next_offset: number;
    };
    expect(page.count).toBeLessThan(40);
    expect(page.has_more).toBe(true);
    expect(page.next_offset).toBe(page.count);
  });
});
