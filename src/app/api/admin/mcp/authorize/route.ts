import { logActivity } from "@/lib/activity";
import {
  apiError,
  apiSuccess,
  apiValidationError,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
  withAdminGuard,
} from "@/lib/apiResponse";
import {
  buildAuthorizationRedirectUrl,
  issueAuthorizationCode,
  resolvePublicOrigin,
  validateAuthorizeRequestParams,
} from "@/lib/mcpOAuth";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";
import { z } from "zod";

const authorizeDecisionSchema = z.object({
  decision: z.enum(["approve", "deny"]),
  clientId: z.string().min(1).max(200),
  redirectUri: z.string().min(1).max(2048),
  responseType: z.string().min(1).max(32),
  codeChallenge: z.string().min(43).max(128),
  codeChallengeMethod: z.string().default("S256"),
  state: z.string().max(1024).optional().nullable(),
  resource: z.string().max(2048).optional().nullable(),
  scope: z.string().max(256).optional().nullable(),
});

export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.smallPublic,
    );
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = authorizeDecisionSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return apiValidationError(parsed.error.issues);
    }

    const data = parsed.data;
    const origin = resolvePublicOrigin(request);

    const validated = await validateAuthorizeRequestParams(
      {
        clientId: data.clientId,
        redirectUri: data.redirectUri,
        responseType: data.responseType,
        codeChallenge: data.codeChallenge,
        codeChallengeMethod: data.codeChallengeMethod,
        state: data.state ?? null,
        resource: data.resource ?? null,
        scope: data.scope ?? null,
      },
      origin,
    );

    if (!validated.ok) {
      return apiError(validated.error, 400);
    }

    if (data.decision === "deny") {
      const redirectUrl = buildAuthorizationRedirectUrl({
        redirectUri: validated.data.redirectUri,
        origin,
        state: validated.data.state,
        error: "access_denied",
        errorDescription: "Admin declined the authorization request",
      });
      return apiSuccess({ redirectUrl }, 200, PRIVATE_NO_STORE_HEADERS);
    }

    const issued = await issueAuthorizationCode({
      validated: validated.data,
      userId: session.user.id,
      origin,
    });

    await logActivity({
      action: "CREATE",
      entityType: "mcp_connection",
      entityName: `تفويض OAuth: ${validated.data.client.clientName}`,
      userId: session.user.id,
    });

    return apiSuccess(
      { redirectUrl: issued.redirectUrl },
      200,
      PRIVATE_NO_STORE_HEADERS,
    );
  },
  { errorMessage: "حدث خطأ أثناء معالجة طلب التفويض" },
);
