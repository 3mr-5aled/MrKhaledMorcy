import { getAuthSession } from "@/lib/apiResponse";
import McpAuthorizeClient from "@/components/admin/mcp/McpAuthorizeClient";
import {
  resolvePublicOrigin,
  validateAuthorizeRequestParams,
} from "@/lib/mcpOAuth";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

interface SearchParams {
  client_id?: string;
  redirect_uri?: string;
  response_type?: string;
  code_challenge?: string;
  code_challenge_method?: string;
  state?: string;
  resource?: string;
  scope?: string;
}

export default async function McpAuthorizePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const headerStore = await headers();
  const host =
    headerStore.get("x-forwarded-host") || headerStore.get("host") || "localhost:3000";
  const proto = headerStore.get("x-forwarded-proto") || "https";
  const syntheticReq = new Request(`${proto}://${host}/admin/mcp-authorize`, {
    headers: headerStore,
  });
  const origin = resolvePublicOrigin(syntheticReq);

  const [session, validation] = await Promise.all([
    getAuthSession(),
    validateAuthorizeRequestParams(
      {
        clientId: params.client_id ?? null,
        redirectUri: params.redirect_uri ?? null,
        responseType: params.response_type ?? null,
        codeChallenge: params.code_challenge ?? null,
        codeChallengeMethod: params.code_challenge_method ?? null,
        state: params.state ?? null,
        resource: params.resource ?? null,
        scope: params.scope ?? null,
      },
      origin,
    ),
  ]);

  if (!validation.ok) {
    return (
      <McpAuthorizeClient
        errorMessage={validation.error}
        adminEmail={session?.user?.email ?? null}
        adminName={session?.user?.name ?? null}
      />
    );
  }

  return (
    <McpAuthorizeClient
      adminEmail={session?.user?.email ?? null}
      adminName={session?.user?.name ?? null}
      requestData={{
        clientId: validation.data.client.clientId,
        clientName: validation.data.client.clientName,
        redirectUri: validation.data.redirectUri,
        redirectHost: validation.data.redirectHost,
        responseType: params.response_type || "code",
        codeChallenge: validation.data.codeChallenge,
        codeChallengeMethod: validation.data.codeChallengeMethod,
        state: validation.data.state,
        resource: validation.data.resource,
        scope: validation.data.scope,
      }}
    />
  );
}
