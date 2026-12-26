import { logActivity } from "@/lib/activity";
import {
  apiError,
  apiSuccess,
  apiValidationError,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
  withAdminGuard,
} from "@/lib/apiResponse";
import { formatEgyptDate } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import {
  createManualOAuthClient,
  createPersonalAccessToken,
  getMcpResourceUrl,
  resolvePublicOrigin,
} from "@/lib/mcpOAuth";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";
import { z } from "zod";

const createSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("PAT"),
    name: z
      .string()
      .trim()
      .min(2, "اسم المفتاح يجب أن يكون حرفين على الأقل")
      .max(120, "اسم المفتاح طويل جداً"),
    expiresInDays: z.number().int().min(1).max(365).optional().nullable(),
  }),
  z.object({
    kind: z.literal("OAUTH_CLIENT"),
    clientName: z
      .string()
      .trim()
      .min(2, "اسم التطبيق يجب أن يكون حرفين على الأقل")
      .max(120, "اسم التطبيق طويل جداً"),
    redirectUris: z
      .array(z.string().trim().min(1).max(2048))
      .min(1, "يجب إدخال رابط إعادة توجيه واحد على الأقل")
      .max(12, "الحد الأقصى 12 رابط إعادة توجيه"),
  }),
]);

export const GET = withAdminGuard(
  async (request) => {
    const origin = resolvePublicOrigin(request);

    const [connections, manualClients] = await Promise.all([
      db.mcpConnection.findMany({
        orderBy: [{ revokedAt: "asc" }, { createdAt: "desc" }],
        take: 100,
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
          client: { select: { clientId: true, clientName: true, isDynamic: true } },
        },
      }),
      db.mcpOAuthClient.findMany({
        where: { isDynamic: false },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          createdBy: { select: { id: true, name: true, email: true } },
          _count: { select: { connections: true } },
        },
      }),
    ]);

    return apiSuccess(
      {
        origin,
        mcpUrl: getMcpResourceUrl(origin),
        connections: connections.map((c) => ({
          id: c.id,
          name: c.name,
          kind: c.kind,
          scope: c.scope,
          isRevoked: Boolean(c.revokedAt),
          revokedAt: c.revokedAt,
          revokedAtEgypt: c.revokedAt ? formatEgyptDate(c.revokedAt) : null,
          lastUsedAt: c.lastUsedAt,
          lastUsedAtEgypt: c.lastUsedAt ? formatEgyptDate(c.lastUsedAt) : null,
          accessTokenExpiresAt: c.accessTokenExpiresAt,
          accessTokenExpiresAtEgypt: c.accessTokenExpiresAt
            ? formatEgyptDate(c.accessTokenExpiresAt)
            : null,
          createdAt: c.createdAt,
          createdAtEgypt: formatEgyptDate(c.createdAt),
          user: c.user,
          clientName: c.client?.clientName ?? null,
        })),
        manualClients: manualClients.map((cl) => ({
          id: cl.id,
          clientId: cl.clientId,
          clientName: cl.clientName,
          redirectUris: cl.redirectUris,
          connectionsCount: cl._count.connections,
          createdAt: cl.createdAt,
          createdAtEgypt: formatEgyptDate(cl.createdAt),
          createdBy: cl.createdBy,
        })),
      },
      200,
      PRIVATE_NO_STORE_HEADERS,
    );
  },
  { errorMessage: "حدث خطأ أثناء جلب اتصالات MCP" },
);

export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.smallPublic,
    );
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = createSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return apiValidationError(parsed.error.issues);
    }

    if (parsed.data.kind === "PAT") {
      const created = await createPersonalAccessToken({
        name: parsed.data.name,
        adminUserId: session.user.id,
        expiresInDays: parsed.data.expiresInDays ?? null,
      });

      await logActivity({
        action: "CREATE",
        entityType: "mcp_connection",
        entityId: created.connection.id,
        entityName: `مفتاح وصول: ${created.connection.name}`,
        userId: session.user.id,
      });

      return apiSuccess(
        {
          kind: "PAT",
          id: created.connection.id,
          name: created.connection.name,
          token: created.token,
        },
        201,
        PRIVATE_NO_STORE_HEADERS,
      );
    }

    const clientResult = await createManualOAuthClient({
      clientName: parsed.data.clientName,
      redirectUris: parsed.data.redirectUris,
      adminUserId: session.user.id,
    });

    if (!clientResult.ok) {
      return apiError(clientResult.reason, 400);
    }

    await logActivity({
      action: "CREATE",
      entityType: "mcp_connection",
      entityId: clientResult.client.id,
      entityName: `تطبيق OAuth يدوي: ${clientResult.client.clientName}`,
      userId: session.user.id,
    });

    return apiSuccess(
      {
        kind: "OAUTH_CLIENT",
        ...clientResult.client,
      },
      201,
      PRIVATE_NO_STORE_HEADERS,
    );
  },
  { errorMessage: "حدث خطأ أثناء إنشاء بيانات الربط" },
);
