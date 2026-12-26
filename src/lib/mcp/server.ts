import type { McpActor } from "@/lib/mcpOAuth";
import { registerPlatformPrompts } from "@/lib/mcp/prompts";
import { registerPlatformResources } from "@/lib/mcp/resources";
import { registerAnalyticsTools } from "@/lib/mcp/tools/analytics";
import { registerAnswerAndMediaTools } from "@/lib/mcp/tools/answers";
import { registerCurriculumTools } from "@/lib/mcp/tools/curriculum";
import { registerQuizTools } from "@/lib/mcp/tools/quizzes";
import { registerSessionTools } from "@/lib/mcp/tools/sessions";
import { registerStudentTools } from "@/lib/mcp/tools/students";
import { McpServer } from "@modelcontextprotocol/server";

export const MCP_SERVER_INFO = {
  name: "mr-khaled-morcy-admin-mcp-server",
  title: "منصة مستر خالد مرسي",
  version: "1.0.0",
  description:
    "لوحة تحكم منصة مستر خالد مرسي التعليمية — إدارة المنهج والاختبارات والإجابات والحصص المباشرة ولوحة الشرف.",
} as const;

export const MCP_SERVER_INSTRUCTIONS = [
  "You are connected to the Mr. Khaled Morcy Educational Platform Admin MCP Server.",
  "Always call platform_get_curriculum_tree first to obtain valid Grade, Unit, and Lesson IDs before creating or organizing content.",
  "All new Quizzes and Study Answers are saved as DRAFT by default; only call publish/schedule tools when explicitly instructed by the teacher.",
  "Destructive delete operations are intentionally unavailable via MCP; hide items using is_visible=false or revert to DRAFT instead.",
  "Reply to the teacher in clear Arabic (RTL) and include any admin preview/edit links returned by tools.",
].join(" ");

/**
 * Factory producing a fresh McpServer instance bound to one authenticated admin actor.
 * Must be called per request / connection (never shared across concurrent HTTP requests).
 */
export function createPlatformMcpServer(actor: McpActor): McpServer {
  const origin = actor.origin.replace(/\/+$/, "");
  const server = new McpServer(
    {
      ...MCP_SERVER_INFO,
      websiteUrl: origin,
      icons: [
        {
          src: `${origin}/images/brand-logo-app.png`,
          mimeType: "image/png",
          sizes: ["512x512"],
        },
        {
          src: `${origin}/images/logo.png`,
          mimeType: "image/png",
          sizes: ["512x512"],
          theme: "light",
        },
        {
          src: `${origin}/images/brand-logo-app.png`,
          mimeType: "image/png",
          sizes: ["512x512"],
          theme: "dark",
        },
      ],
    },
    {
      instructions: MCP_SERVER_INSTRUCTIONS,
    },
  );

  registerCurriculumTools(server, actor);
  registerQuizTools(server, actor);
  registerAnswerAndMediaTools(server, actor);
  registerStudentTools(server, actor);
  registerSessionTools(server, actor);
  registerAnalyticsTools(server, actor);
  registerPlatformPrompts(server);
  registerPlatformResources(server);

  return server;
}
