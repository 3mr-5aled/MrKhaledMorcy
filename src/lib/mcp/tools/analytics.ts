import { formatEgyptDate } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import type { McpActor } from "@/lib/mcpOAuth";
import {
  adminUrl,
  CHARACTER_LIMIT,
  mapPrismaToolError,
  mcpError,
  mcpJson,
  mcpText,
} from "@/lib/mcp/helpers";
import { normalizeEgyptianPhone } from "@/lib/phoneUtils";
import { computeQuizAnalytics } from "@/lib/quizEvaluation";
import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

export function registerAnalyticsTools(server: McpServer, actor: McpActor) {
  server.registerTool(
    "platform_get_quiz_analytics",
    {
      title: "Get Quiz Analytics (Read-Only, Privacy-Safe)",
      description: `Fetch read-only analytics for a Quiz: total attempts, unique participants, average score/percentage, highest/lowest score, pending manual essay reviews, per-question accuracy rates, and top/recent attempts.

PRIVACY GUARDRAIL: Student and parent phone numbers are intentionally omitted from quiz analytics summaries.`,
      inputSchema: z.strictObject({
        quiz_id: z.string().min(1).max(64).describe("Quiz ID"),
        top_attempts_limit: z
          .number()
          .int()
          .min(1)
          .max(50)
          .default(15)
          .describe("How many student attempts to include in the summary"),
        sort_attempts_by: z
          .enum(["score_desc", "recent"])
          .default("score_desc")
          .describe("Sort attempts by highest score or most recent submission"),
        response_format: z.enum(["markdown", "json"]).default("markdown"),
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ quiz_id, top_attempts_limit, sort_attempts_by, response_format }) => {
      try {
        const quiz = await db.quiz.findUnique({
          where: { id: quiz_id },
          include: {
            questions: {
              orderBy: [{ section: { order: "asc" } }, { order: "asc" }],
            },
            attempts: {
              orderBy: { submittedAt: "desc" },
              include: {
                participant: {
                  select: { id: true, name: true },
                },
                answers: true,
              },
            },
          },
        });

        if (!quiz) {
          return mcpError(
            `الاختبار '${quiz_id}' غير موجود. استدعِ platform_list_quizzes لمعرفة المعرفات الصحيحة.`,
          );
        }

        const { summary, questionStats } = computeQuizAnalytics(
          quiz.questions,
          quiz.attempts,
        );

        const orderedAttempts = [...quiz.attempts].sort((a, b) =>
          sort_attempts_by === "score_desc"
            ? b.percentage - a.percentage || b.totalScore - a.totalScore
            : b.submittedAt.getTime() - a.submittedAt.getTime(),
        );

        // Privacy guardrail: strictly omit phone & parentPhone from analytics
        const attemptsSummary = orderedAttempts
          .slice(0, top_attempts_limit)
          .map((a) => ({
            attemptId: a.id,
            participantId: a.participant.id,
            participantName: a.participant.name,
            attemptNumber: a.attemptNumber,
            totalScore: a.totalScore,
            maxScore: a.maxScore,
            percentage: a.percentage,
            gradingStatus: a.gradingStatus,
            submittedAtEgypt: formatEgyptDate(a.submittedAt),
          }));

        const analyticsUrl = adminUrl(actor, `/admin/quizzes/${quiz.id}/analytics`);
        const payload = {
          quiz: {
            id: quiz.id,
            title: quiz.title,
            status: quiz.status,
            totalPoints: quiz.totalPoints,
          },
          summary,
          questionStats: questionStats.map((q) => ({
            questionId: q.questionId,
            promptPreview: q.prompt.slice(0, 140),
            type: q.type,
            points: q.points,
            totalResponses: q.totalResponses,
            correctCount: q.correctCount,
            accuracyRate: q.accuracyRate,
          })),
          attempts: attemptsSummary,
          analyticsUrl,
        };

        if (response_format === "json") {
          const text = JSON.stringify(payload, null, 2);
          return mcpJson(payload, text.slice(0, CHARACTER_LIMIT));
        }

        const lines = [
          `# إحصائيات الاختبار: ${quiz.title}`,
          `- إجمالي المحاولات: ${summary.totalAttempts} (${summary.uniqueParticipants} طالب)`,
          `- متوسط الدرجة: ${summary.averageScore} / ${quiz.totalPoints} (${summary.averagePercentage}%)`,
          `- أعلى درجة: ${summary.highestScore} | أقل درجة: ${summary.lowestScore}`,
          `- محاولات بانتظار التصحيح اليدوي: ${summary.pendingReviews}`,
          `- رابط صفحة التحليلات والتصحيح: ${analyticsUrl}`,
          "",
        ];

        if (attemptsSummary.length > 0) {
          lines.push(
            sort_attempts_by === "score_desc"
              ? `## أعلى ${attemptsSummary.length} محاولات`
              : `## أحدث ${attemptsSummary.length} محاولات`,
          );
          for (const a of attemptsSummary) {
            lines.push(
              `- **${a.participantName}**: ${a.totalScore}/${a.maxScore} (${a.percentage}%) — \`${a.gradingStatus}\` (${a.submittedAtEgypt})`,
            );
          }
          lines.push("");
        }

        if (questionStats.length > 0) {
          const hardest = [...questionStats]
            .filter((q) => q.totalResponses > 0)
            .sort((a, b) => a.accuracyRate - b.accuracyRate)
            .slice(0, 5);
          if (hardest.length > 0) {
            lines.push("## أصعب الأسئلة (أقل نسبة إجابات صحيحة)");
            for (const q of hardest) {
              lines.push(
                `- نسبة الصح **${q.accuracyRate}%** (${q.correctCount}/${q.totalResponses}) — ${q.prompt.slice(0, 110)}`,
              );
            }
          }
        }

        return mcpText(lines.join("\n").slice(0, CHARACTER_LIMIT));
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر جلب تحليلات الاختبار"));
      }
    },
  );

  server.registerTool(
    "platform_search_quiz_participant",
    {
      title: "Search Quiz Participant Progress (Read-Only)",
      description: `Look up a specific Quiz Participant by Arabic/English name or Egyptian mobile number to inspect their quiz attempt history and scores.
Note: Contact phone numbers are omitted unless include_contact_info=true is explicitly requested by the teacher.`,
      inputSchema: z.strictObject({
        query: z
          .string()
          .min(2)
          .max(120)
          .describe("Student name substring or Egyptian phone number (e.g. '01012345678')"),
        include_contact_info: z
          .boolean()
          .default(false)
          .describe("Keep false unless teacher explicitly asks for the student's/parent's phone number"),
        limit: z.number().int().min(1).max(20).default(10),
        response_format: z.enum(["markdown", "json"]).default("markdown"),
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ query, include_contact_info, limit, response_format }) => {
      try {
        const trimmed = query.trim();
        const normalizedPhone = normalizeEgyptianPhone(trimmed);

        const participants = await db.quizParticipant.findMany({
          where: normalizedPhone
            ? { phone: normalizedPhone }
            : {
                name: { contains: trimmed, mode: "insensitive" },
              },
          take: limit,
          include: {
            grade: { select: { name: true } },
            attempts: {
              orderBy: { submittedAt: "desc" },
              take: 15,
              include: {
                quiz: { select: { id: true, title: true } },
              },
            },
          },
        });

        const items = participants.map((p) => ({
          id: p.id,
          name: p.name,
          gradeName: p.grade?.name ?? null,
          ...(include_contact_info
            ? { phone: p.phone, parentPhone: p.parentPhone }
            : {}),
          attemptCount: p.attempts.length,
          recentAttempts: p.attempts.map((a) => ({
            quizId: a.quiz.id,
            quizTitle: a.quiz.title,
            totalScore: a.totalScore,
            maxScore: a.maxScore,
            percentage: a.percentage,
            gradingStatus: a.gradingStatus,
            submittedAtEgypt: formatEgyptDate(a.submittedAt),
          })),
        }));

        if (response_format === "json") {
          return mcpJson({ count: items.length, participants: items });
        }

        if (items.length === 0) {
          return mcpText(`لم يتم العثور على أي طالب اختبار يطابق '${trimmed}'.`);
        }

        const lines = [`# نتائج البحث عن طالب (${items.length})`, ""];
        for (const p of items) {
          lines.push(
            `## ${p.name}${p.gradeName ? ` — ${p.gradeName}` : ""} (ID: \`${p.id}\`)`,
          );
          if (include_contact_info && "phone" in p) {
            lines.push(
              `- هاتف الطالب: ${p.phone}${p.parentPhone ? ` | ولي الأمر: ${p.parentPhone}` : ""}`,
            );
          }
          if (p.recentAttempts.length === 0) {
            lines.push("- لا توجد محاولات مسجلة.");
          } else {
            for (const a of p.recentAttempts) {
              lines.push(
                `- **${a.quizTitle}**: ${a.totalScore}/${a.maxScore} (${a.percentage}%) — \`${a.gradingStatus}\` (${a.submittedAtEgypt})`,
              );
            }
          }
          lines.push("");
        }

        return mcpText(lines.join("\n").slice(0, CHARACTER_LIMIT));
      } catch (error) {
        return mcpError(mapPrismaToolError(error, "تعذر البحث عن الطالب"));
      }
    },
  );
}
