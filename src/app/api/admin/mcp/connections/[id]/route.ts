import { logActivity } from "@/lib/activity";
import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";

export const DELETE = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (request, { params }, session) => {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") === "client" ? "client" : "connection";

    if (type === "client") {
      const client = await db.mcpOAuthClient.findUnique({ where: { id } });
      if (!client) {
        return apiError("تطبيق OAuth غير موجود", 404);
      }

      await db.$transaction([
        db.mcpConnection.updateMany({
          where: { clientId: client.clientId, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
        db.mcpOAuthClient.delete({ where: { id } }),
      ]);

      await logActivity({
        action: "DELETE",
        entityType: "mcp_connection",
        entityId: client.id,
        entityName: `تطبيق OAuth: ${client.clientName}`,
        userId: session.user.id,
      });

      return apiSuccess({ success: true }, 200, PRIVATE_NO_STORE_HEADERS);
    }

    const connection = await db.mcpConnection.findUnique({ where: { id } });
    if (!connection) {
      return apiError("الاتصال غير موجود", 404);
    }

    if (!connection.revokedAt) {
      await db.mcpConnection.update({
        where: { id },
        data: { revokedAt: new Date() },
      });
    }

    await logActivity({
      action: "DELETE",
      entityType: "mcp_connection",
      entityId: connection.id,
      entityName: `إلغاء اتصال: ${connection.name}`,
      userId: session.user.id,
    });

    return apiSuccess({ success: true }, 200, PRIVATE_NO_STORE_HEADERS);
  },
  { errorMessage: "حدث خطأ أثناء إلغاء الاتصال" },
);
