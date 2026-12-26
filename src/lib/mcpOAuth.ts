import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { AdminRole } from "@/lib/apiResponse";
import { db } from "@/lib/db";

export const MCP_SCOPE = "mcp:admin";
export const MCP_ENDPOINT_PATH = "/api/mcp";
export const OAUTH_AUTHORIZATION_CODE_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const OAUTH_ACCESS_TOKEN_TTL_SECONDS = 3600; // 1 hour
export const OAUTH_REFRESH_TOKEN_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 days
export const OAUTH_DCR_UNAPPROVED_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const MAX_DCR_REDIRECT_URIS = 12;
export const LAST_USED_THROTTLE_MS = 60 * 1000;

export const DEFAULT_ALLOWED_REDIRECT_HOSTS = [
  "oauth-redirect.googleusercontent.com",
  "oauth-redirect-sandbox.googleusercontent.com",
  "vertexaisearch.cloud.google.com",
  "gemini.google.com",
  "claude.ai",
  "chatgpt.com",
] as const;

export const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export interface McpActor {
  userId: string;
  email: string | null;
  name: string | null;
  role: AdminRole;
  connectionId: string;
  connectionName: string;
  scope: string;
  origin: string;
}

export interface OAuthErrorPayload {
  error:
    | "invalid_request"
    | "invalid_client"
    | "invalid_grant"
    | "unauthorized_client"
    | "unsupported_grant_type"
    | "invalid_scope"
    | "invalid_redirect_uri"
    | "invalid_client_metadata"
    | "invalid_token"
    | "access_denied"
    | "server_error";
  error_description: string;
}

export function hashOpaqueSecret(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function constantTimeEqual(a: string, b: string): boolean {
  const digestA = createHash("sha256").update(a, "utf8").digest();
  const digestB = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(digestA, digestB);
}

export function generateOpaqueToken(prefix: string, byteLength = 32): string {
  return `${prefix}${randomBytes(byteLength).toString("base64url")}`;
}

export function computePkceS256Challenge(codeVerifier: string): string {
  return createHash("sha256").update(codeVerifier, "ascii").digest("base64url");
}

export function verifyPkceS256(
  codeVerifier: string,
  expectedChallenge: string,
): boolean {
  if (
    !codeVerifier ||
    !expectedChallenge ||
    codeVerifier.length < 43 ||
    codeVerifier.length > 128
  ) {
    return false;
  }
  const computed = computePkceS256Challenge(codeVerifier);
  return constantTimeEqual(computed, expectedChallenge);
}

/**
 * Resolves the canonical public HTTPS origin for OAuth metadata, `iss`, and admin URLs.
 * Prefers configured production URLs to avoid Host-header spoofing, while still working
 * seamlessly on Vercel Preview URLs and local development.
 */
export function resolvePublicOrigin(request?: Request): string {
  const configured =
    process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL;

  if (configured && process.env.VERCEL_ENV !== "preview") {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall through to request-derived origin
    }
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  }

  if (request) {
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    if (forwardedHost) {
      const proto =
        forwardedProto === "http" || forwardedProto === "https"
          ? forwardedProto
          : LOOPBACK_HOSTS.has(forwardedHost.split(":")[0].toLowerCase())
            ? "http"
            : "https";
      try {
        return new URL(`${proto}://${forwardedHost}`).origin;
      } catch {
        // Fall through
      }
    }
    try {
      return new URL(request.url).origin;
    } catch {
      // Fall through
    }
  }

  return "http://localhost:3000";
}

export function getMcpResourceUrl(origin: string): string {
  return `${origin.replace(/\/+$/, "")}${MCP_ENDPOINT_PATH}`;
}

export function getProtectedResourceMetadataUrl(origin: string): string {
  return `${origin.replace(/\/+$/, "")}/.well-known/oauth-protected-resource${MCP_ENDPOINT_PATH}`;
}

export function buildProtectedResourceMetadata(origin: string) {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return {
    resource: getMcpResourceUrl(cleanOrigin),
    authorization_servers: [cleanOrigin],
    scopes_supported: [MCP_SCOPE],
    bearer_methods_supported: ["header"],
    resource_name: "منصة مستر خالد مرسي",
    resource_documentation: `${cleanOrigin}/admin/mcp`,
    logo_uri: `${cleanOrigin}/images/brand-logo-app.png`,
  };
}

export function buildAuthorizationServerMetadata(origin: string) {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return {
    issuer: cleanOrigin,
    authorization_endpoint: `${cleanOrigin}/admin/mcp-authorize`,
    token_endpoint: `${cleanOrigin}/api/oauth/token`,
    registration_endpoint: `${cleanOrigin}/api/oauth/register`,
    revocation_endpoint: `${cleanOrigin}/api/oauth/revoke`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: [
      "none",
      "client_secret_post",
      "client_secret_basic",
    ],
    scopes_supported: [MCP_SCOPE],
    authorization_response_iss_parameter_supported: true,
  };
}

function escapeHeaderParam(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export function buildWwwAuthenticateHeader(
  origin: string,
  error?: string,
  errorDescription?: string,
): string {
  const parts = [
    `resource_metadata="${escapeHeaderParam(getProtectedResourceMetadataUrl(origin))}"`,
    `scope="${MCP_SCOPE}"`,
  ];
  if (error) {
    parts.push(`error="${escapeHeaderParam(error)}"`);
  }
  if (errorDescription) {
    parts.push(`error_description="${escapeHeaderParam(errorDescription)}"`);
  }
  return `Bearer ${parts.join(", ")}`;
}

export function buildOAuthCorsHeaders(
  methods = "GET, POST, OPTIONS",
  extraHeaders?: Record<string, string>,
): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers":
      "Authorization, Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version",
    "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
    ...extraHeaders,
  };
}

export function getAllowedRedirectHosts(extraHosts?: string[]): Set<string> {
  const hosts = new Set<string>(DEFAULT_ALLOWED_REDIRECT_HOSTS);
  const envRaw = process.env.MCP_EXTRA_REDIRECT_HOSTS;
  if (envRaw) {
    for (const entry of envRaw.split(",")) {
      const normalized = entry.trim().toLowerCase();
      if (normalized) hosts.add(normalized);
    }
  }
  if (extraHosts) {
    for (const entry of extraHosts) {
      const normalized = entry.trim().toLowerCase();
      if (normalized) hosts.add(normalized);
    }
  }
  return hosts;
}

export function isAllowedRedirectUri(
  rawUri: string,
  options?: { allowAnyHttps?: boolean; extraHosts?: string[]; allowWildcardSuffix?: boolean },
):
  | { ok: true; normalized: string; host: string }
  | { ok: false; reason: string } {
  if (!rawUri || rawUri.length > 2048) {
    return { ok: false, reason: "Redirect URI is empty or exceeds 2048 characters" };
  }

  const hasWildcardSuffix = rawUri.endsWith("/*");
  if (hasWildcardSuffix && !options?.allowWildcardSuffix) {
    return {
      ok: false,
      reason: "Wildcard redirect URIs are only allowed for admin-registered manual OAuth clients",
    };
  }

  const candidateToParse = hasWildcardSuffix ? rawUri.slice(0, -1) : rawUri;

  let parsed: URL;
  try {
    parsed = new URL(candidateToParse);
  } catch {
    return { ok: false, reason: `Invalid URL: ${rawUri}` };
  }

  if (parsed.hash) {
    return { ok: false, reason: "Redirect URI must not contain a fragment (#)" };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: "Redirect URI must not include credentials" };
  }

  if (hasWildcardSuffix && (parsed.search || parsed.protocol !== "https:")) {
    return {
      ok: false,
      reason: "Wildcard redirect URIs must use https:// and have no query string",
    };
  }

  const host = parsed.hostname.toLowerCase();

  if (parsed.protocol === "http:") {
    if (LOOPBACK_HOSTS.has(host)) {
      return { ok: true, normalized: parsed.toString(), host };
    }
    return {
      ok: false,
      reason: `Plain HTTP redirect URIs are only permitted for localhost/127.0.0.1 (got ${host})`,
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      ok: false,
      reason: `Unsupported redirect URI scheme: ${parsed.protocol}`,
    };
  }

  const normalized = hasWildcardSuffix ? `${parsed.toString()}*` : parsed.toString();

  if (options?.allowAnyHttps) {
    return { ok: true, normalized, host };
  }

  const allowedHosts = getAllowedRedirectHosts(options?.extraHosts);
  if (!allowedHosts.has(host)) {
    return {
      ok: false,
      reason: `Redirect URI host '${host}' is not on the Dynamic Client Registration allowlist`,
    };
  }

  return { ok: true, normalized, host };
}

export function validateRedirectUris(
  rawUris: unknown,
  options?: {
    allowAnyHttps?: boolean;
    extraHosts?: string[];
    maxCount?: number;
    allowWildcardSuffix?: boolean;
  },
): { ok: true; uris: string[] } | { ok: false; reason: string } {
  if (!Array.isArray(rawUris) || rawUris.length === 0) {
    return { ok: false, reason: "At least one redirect_uri is required" };
  }

  const maxCount = options?.maxCount ?? MAX_DCR_REDIRECT_URIS;
  if (rawUris.length > maxCount) {
    return {
      ok: false,
      reason: `At most ${maxCount} redirect_uris are permitted`,
    };
  }

  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const item of rawUris) {
    if (typeof item !== "string") {
      return { ok: false, reason: "Every redirect_uri must be a string" };
    }
    const check = isAllowedRedirectUri(item.trim(), options);
    if (!check.ok) {
      return { ok: false, reason: check.reason };
    }
    if (!seen.has(check.normalized)) {
      seen.add(check.normalized);
      normalized.push(check.normalized);
    }
  }

  return { ok: true, uris: normalized };
}

/**
 * Matches an incoming authorize `redirect_uri` against a client's registered URIs.
 * Supports exact matches and, for manual OAuth clients, safe path-prefix wildcards
 * ending with `/*` (required for Gemini's per-connection `/r/user_bound_custom-mcp-<id>` URIs).
 */
export function matchesRegisteredRedirectUri(
  registeredUris: string[],
  incomingUri: string,
  options?: { allowWildcard?: boolean },
): boolean {
  if (!incomingUri || incomingUri.length > 2048) return false;
  if (registeredUris.includes(incomingUri)) return true;

  let incoming: URL;
  try {
    incoming = new URL(incomingUri);
  } catch {
    return false;
  }
  if (
    incoming.hash ||
    incoming.username ||
    incoming.password ||
    incoming.pathname.includes("..")
  ) {
    return false;
  }

  if (!options?.allowWildcard) return false;

  for (const registered of registeredUris) {
    if (!registered.endsWith("/*")) continue;
    try {
      const prefix = new URL(registered.slice(0, -1));
      if (
        prefix.protocol === "https:" &&
        incoming.protocol === "https:" &&
        incoming.origin === prefix.origin &&
        incoming.pathname.startsWith(prefix.pathname) &&
        incoming.pathname.length > prefix.pathname.length
      ) {
        return true;
      }
    } catch {
      continue;
    }
  }

  return false;
}

export function normalizeResourceUri(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    url.hash = "";
    return url.toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export function isValidResourceForServer(
  resource: string | null | undefined,
  origin: string,
): boolean {
  if (!resource) return true;
  const normalized = normalizeResourceUri(resource);
  if (!normalized) return false;
  const expectedMcp = normalizeResourceUri(getMcpResourceUrl(origin));
  const expectedOrigin = normalizeResourceUri(origin);
  return normalized === expectedMcp || normalized === expectedOrigin;
}

export function parseClientCredentials(
  request: Request,
  bodyParams: Record<string, string | undefined>,
):
  | {
      ok: true;
      clientId: string | null;
      clientSecret: string | null;
      authMethod: "client_secret_basic" | "client_secret_post" | "none";
    }
  | { ok: false; error: OAuthErrorPayload } {
  const authHeader = request.headers.get("authorization");
  let headerClientId: string | null = null;
  let headerClientSecret: string | null = null;

  if (authHeader && authHeader.toLowerCase().startsWith("basic ")) {
    const encoded = authHeader.slice(6).trim();
    try {
      const decoded = Buffer.from(encoded, "base64").toString("utf8");
      const colonIdx = decoded.indexOf(":");
      if (colonIdx === -1) {
        return {
          ok: false,
          error: {
            error: "invalid_client",
            error_description: "Malformed HTTP Basic authorization header",
          },
        };
      }
      headerClientId = decodeURIComponent(decoded.slice(0, colonIdx));
      headerClientSecret = decodeURIComponent(decoded.slice(colonIdx + 1));
    } catch {
      return {
        ok: false,
        error: {
          error: "invalid_client",
          error_description: "Invalid HTTP Basic authorization encoding",
        },
      };
    }
  }

  const bodyClientId = bodyParams.client_id?.trim() || null;
  const bodyClientSecret = bodyParams.client_secret?.trim() || null;

  if (headerClientId && bodyClientSecret) {
    return {
      ok: false,
      error: {
        error: "invalid_request",
        error_description: "Client must not use more than one authentication method",
      },
    };
  }

  if (headerClientId) {
    if (bodyClientId && bodyClientId !== headerClientId) {
      return {
        ok: false,
        error: {
          error: "invalid_client",
          error_description: "Mismatched client_id between header and body",
        },
      };
    }
    return {
      ok: true,
      clientId: headerClientId,
      clientSecret: headerClientSecret,
      authMethod: "client_secret_basic",
    };
  }

  return {
    ok: true,
    clientId: bodyClientId,
    clientSecret: bodyClientSecret,
    authMethod: bodyClientSecret ? "client_secret_post" : "none",
  };
}

export function buildAuthorizationRedirectUrl(params: {
  redirectUri: string;
  origin: string;
  state?: string | null;
  code?: string;
  error?: string;
  errorDescription?: string;
}): string {
  const target = new URL(params.redirectUri);
  if (params.code) {
    target.searchParams.set("code", params.code);
  }
  if (params.error) {
    target.searchParams.set("error", params.error);
  }
  if (params.errorDescription) {
    target.searchParams.set("error_description", params.errorDescription);
  }
  if (params.state) {
    target.searchParams.set("state", params.state);
  }
  // RFC 9207 issuer identification parameter (expected by Gemini and modern MCP OAuth clients)
  target.searchParams.set("iss", params.origin.replace(/\/+$/, ""));
  return target.toString();
}

export async function registerDynamicOAuthClient(input: {
  clientName?: unknown;
  redirectUris?: unknown;
  tokenEndpointAuthMethod?: unknown;
  grantTypes?: unknown;
  now?: Date;
}): Promise<
  | {
      ok: true;
      data: {
        client_id: string;
        client_secret?: string;
        client_id_issued_at: number;
        client_secret_expires_at?: number;
        client_name: string;
        redirect_uris: string[];
        grant_types: string[];
        response_types: string[];
        token_endpoint_auth_method: string;
      };
    }
  | { ok: false; status: 400; error: OAuthErrorPayload }
> {
  const now = input.now ?? new Date();
  const redirectCheck = validateRedirectUris(input.redirectUris, {
    allowAnyHttps: false,
  });
  if (!redirectCheck.ok) {
    return {
      ok: false,
      status: 400,
      error: {
        error: "invalid_redirect_uri",
        error_description: redirectCheck.reason,
      },
    };
  }

  const rawName =
    typeof input.clientName === "string" && input.clientName.trim().length > 0
      ? input.clientName.trim().slice(0, 120)
      : "MCP Client";

  const requestedAuthMethod =
    typeof input.tokenEndpointAuthMethod === "string"
      ? input.tokenEndpointAuthMethod.trim()
      : "none";

  const supportedAuthMethods = new Set([
    "none",
    "client_secret_post",
    "client_secret_basic",
  ]);
  if (!supportedAuthMethods.has(requestedAuthMethod)) {
    return {
      ok: false,
      status: 400,
      error: {
        error: "invalid_client_metadata",
        error_description: `Unsupported token_endpoint_auth_method: ${requestedAuthMethod}`,
      },
    };
  }

  const grantTypes = ["authorization_code", "refresh_token"];
  if (Array.isArray(input.grantTypes) && input.grantTypes.length > 0) {
    for (const g of input.grantTypes) {
      if (g !== "authorization_code" && g !== "refresh_token") {
        return {
          ok: false,
          status: 400,
          error: {
            error: "invalid_client_metadata",
            error_description: `Unsupported grant_type: ${String(g)}`,
          },
        };
      }
    }
  }

  // Opportunistic cleanup of expired, never-authorized dynamic registrations
  await db.mcpOAuthClient
    .deleteMany({
      where: {
        isDynamic: true,
        expiresAt: { lt: now },
        connections: { none: {} },
      },
    })
    .catch(() => {});

  const clientId = generateOpaqueToken("mcp_cid_", 18);
  const needsSecret = requestedAuthMethod !== "none";
  const clientSecret = needsSecret ? generateOpaqueToken("mcp_sec_", 32) : undefined;
  const clientSecretHash = clientSecret ? hashOpaqueSecret(clientSecret) : null;

  await db.mcpOAuthClient.create({
    data: {
      clientId,
      clientSecretHash,
      clientName: rawName,
      redirectUris: redirectCheck.uris,
      grantTypes,
      tokenEndpointAuthMethod: requestedAuthMethod,
      isDynamic: true,
      expiresAt: new Date(now.getTime() + OAUTH_DCR_UNAPPROVED_TTL_MS),
    },
  });

  const issuedAt = Math.floor(now.getTime() / 1000);
  return {
    ok: true,
    data: {
      client_id: clientId,
      ...(clientSecret
        ? { client_secret: clientSecret, client_secret_expires_at: 0 }
        : {}),
      client_id_issued_at: issuedAt,
      client_name: rawName,
      redirect_uris: redirectCheck.uris,
      grant_types: grantTypes,
      response_types: ["code"],
      token_endpoint_auth_method: requestedAuthMethod,
    },
  };
}

export async function createManualOAuthClient(input: {
  clientName: string;
  redirectUris: string[];
  adminUserId: string;
}): Promise<
  | {
      ok: true;
      client: {
        id: string;
        clientId: string;
        clientSecret: string;
        clientName: string;
        redirectUris: string[];
      };
    }
  | { ok: false; reason: string }
> {
  const redirectCheck = validateRedirectUris(input.redirectUris, {
    allowAnyHttps: true,
    allowWildcardSuffix: true,
  });
  if (!redirectCheck.ok) {
    return { ok: false, reason: redirectCheck.reason };
  }

  const clientId = generateOpaqueToken("mcp_cid_", 18);
  const clientSecret = generateOpaqueToken("mcp_sec_", 32);

  const created = await db.mcpOAuthClient.create({
    data: {
      clientId,
      clientSecretHash: hashOpaqueSecret(clientSecret),
      clientName: input.clientName.trim().slice(0, 120),
      redirectUris: redirectCheck.uris,
      grantTypes: ["authorization_code", "refresh_token"],
      tokenEndpointAuthMethod: "client_secret_post",
      isDynamic: false,
      createdByUserId: input.adminUserId,
      expiresAt: null,
    },
  });

  return {
    ok: true,
    client: {
      id: created.id,
      clientId: created.clientId,
      clientSecret,
      clientName: created.clientName,
      redirectUris: created.redirectUris,
    },
  };
}

export async function createPersonalAccessToken(input: {
  name: string;
  adminUserId: string;
  expiresInDays?: number | null;
}) {
  const plainToken = generateOpaqueToken("mcp_pat_", 32);
  const expiresAt =
    input.expiresInDays && input.expiresInDays > 0
      ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

  const connection = await db.mcpConnection.create({
    data: {
      userId: input.adminUserId,
      name: input.name.trim().slice(0, 120),
      kind: "PAT",
      scope: MCP_SCOPE,
      accessTokenHash: hashOpaqueSecret(plainToken),
      accessTokenExpiresAt: expiresAt,
    },
    include: {
      user: { select: { id: true, name: true, email: true, role: true } },
    },
  });

  return { connection, token: plainToken };
}

export interface ValidatedAuthorizeRequest {
  client: {
    id: string;
    clientId: string;
    clientName: string;
    redirectUris: string[];
    isDynamic: boolean;
  };
  redirectUri: string;
  redirectHost: string;
  codeChallenge: string;
  codeChallengeMethod: "S256";
  state: string | null;
  resource: string | null;
  scope: string;
}

export async function validateAuthorizeRequestParams(
  params: {
    clientId?: string | null;
    redirectUri?: string | null;
    responseType?: string | null;
    codeChallenge?: string | null;
    codeChallengeMethod?: string | null;
    state?: string | null;
    resource?: string | null;
    scope?: string | null;
  },
  origin: string,
): Promise<
  | { ok: true; data: ValidatedAuthorizeRequest }
  | { ok: false; error: string; canRedirect: boolean; redirectUri?: string }
> {
  const clientId = params.clientId?.trim();
  const redirectUri = params.redirectUri?.trim();

  if (!clientId) {
    return {
      ok: false,
      error: "معرف التطبيق (client_id) مفقود.",
      canRedirect: false,
    };
  }

  const client = await db.mcpOAuthClient.findUnique({
    where: { clientId },
    select: {
      id: true,
      clientId: true,
      clientName: true,
      redirectUris: true,
      isDynamic: true,
      expiresAt: true,
    },
  });

  if (!client || (client.expiresAt && client.expiresAt < new Date())) {
    return {
      ok: false,
      error: "التطبيق غير مسجل أو انتهت صلاحية تسجيله. أعد المحاولة من Gemini.",
      canRedirect: false,
    };
  }

  if (
    !redirectUri ||
    !matchesRegisteredRedirectUri(client.redirectUris, redirectUri, {
      allowWildcard: !client.isDynamic,
    })
  ) {
    return {
      ok: false,
      error: "رابط إعادة التوجيه (redirect_uri) غير مسجل لهذا التطبيق.",
      canRedirect: false,
    };
  }

  const uriHost = (() => {
    try {
      return new URL(redirectUri).hostname;
    } catch {
      return "";
    }
  })();

  if (params.responseType !== "code") {
    return {
      ok: false,
      error: "نوع الاستجابة المطلوب غير مدعوم (يلزم response_type=code).",
      canRedirect: true,
      redirectUri,
    };
  }

  const codeChallenge = params.codeChallenge?.trim();
  const codeChallengeMethod = params.codeChallengeMethod?.trim() || "S256";
  if (!codeChallenge || codeChallenge.length < 43 || codeChallenge.length > 128) {
    return {
      ok: false,
      error: "معامل الحماية PKCE (code_challenge) مفقود أو غير صالح.",
      canRedirect: true,
      redirectUri,
    };
  }

  if (codeChallengeMethod !== "S256") {
    return {
      ok: false,
      error: "طريقة PKCE المدعومة فقط هي S256.",
      canRedirect: true,
      redirectUri,
    };
  }

  if (!isValidResourceForServer(params.resource, origin)) {
    return {
      ok: false,
      error: "معامل المورد (resource) لا يطابق عنوان خادم MCP لهذا الموقع.",
      canRedirect: true,
      redirectUri,
    };
  }

  return {
    ok: true,
    data: {
      client: {
        id: client.id,
        clientId: client.clientId,
        clientName: client.clientName,
        redirectUris: client.redirectUris,
        isDynamic: client.isDynamic,
      },
      redirectUri,
      redirectHost: uriHost,
      codeChallenge,
      codeChallengeMethod: "S256",
      state: params.state ?? null,
      resource: params.resource
        ? normalizeResourceUri(params.resource)
        : normalizeResourceUri(getMcpResourceUrl(origin)),
      scope: params.scope?.trim() || MCP_SCOPE,
    },
  };
}

export async function issueAuthorizationCode(input: {
  validated: ValidatedAuthorizeRequest;
  userId: string;
  origin: string;
  now?: Date;
}): Promise<{ code: string; redirectUrl: string }> {
  const now = input.now ?? new Date();
  const plainCode = generateOpaqueToken("mcp_code_", 32);

  await db.$transaction([
    db.mcpOAuthCode.create({
      data: {
        codeHash: hashOpaqueSecret(plainCode),
        clientId: input.validated.client.clientId,
        userId: input.userId,
        redirectUri: input.validated.redirectUri,
        codeChallenge: input.validated.codeChallenge,
        codeChallengeMethod: input.validated.codeChallengeMethod,
        resource: input.validated.resource,
        scope: input.validated.scope,
        expiresAt: new Date(now.getTime() + OAUTH_AUTHORIZATION_CODE_TTL_MS),
      },
    }),
    // Promote dynamic client from temporary registration to durable once a teacher authorizes it
    db.mcpOAuthClient.update({
      where: { clientId: input.validated.client.clientId },
      data: { expiresAt: null },
    }),
  ]);

  const redirectUrl = buildAuthorizationRedirectUrl({
    redirectUri: input.validated.redirectUri,
    origin: input.origin,
    state: input.validated.state,
    code: plainCode,
  });

  return { code: plainCode, redirectUrl };
}

function verifyClientSecretIfRequired(
  client: { clientSecretHash: string | null; tokenEndpointAuthMethod: string },
  providedSecret: string | null,
): boolean {
  if (!client.clientSecretHash) {
    return true;
  }
  if (!providedSecret) {
    return false;
  }
  return constantTimeEqual(client.clientSecretHash, hashOpaqueSecret(providedSecret));
}

export async function exchangeAuthorizationCode(input: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string | null;
  resource?: string | null;
  origin: string;
  now?: Date;
}): Promise<
  | {
      ok: true;
      data: {
        access_token: string;
        token_type: "Bearer";
        expires_in: number;
        refresh_token: string;
        scope: string;
      };
    }
  | { ok: false; status: 400 | 401; error: OAuthErrorPayload }
> {
  const now = input.now ?? new Date();

  const client = await db.mcpOAuthClient.findUnique({
    where: { clientId: input.clientId },
  });
  if (!client || !verifyClientSecretIfRequired(client, input.clientSecret)) {
    return {
      ok: false,
      status: 401,
      error: {
        error: "invalid_client",
        error_description: "Invalid OAuth client credentials",
      },
    };
  }

  const codeHash = hashOpaqueSecret(input.code);
  const authCode = await db.mcpOAuthCode.findUnique({
    where: { codeHash },
    include: {
      user: { select: { id: true, role: true } },
    },
  });

  if (!authCode) {
    return {
      ok: false,
      status: 400,
      error: {
        error: "invalid_grant",
        error_description: "Authorization code is invalid",
      },
    };
  }

  if (authCode.consumedAt || authCode.expiresAt <= now) {
    return {
      ok: false,
      status: 400,
      error: {
        error: "invalid_grant",
        error_description: "Authorization code has expired or was already used",
      },
    };
  }

  if (
    authCode.clientId !== client.clientId ||
    authCode.redirectUri !== input.redirectUri
  ) {
    return {
      ok: false,
      status: 400,
      error: {
        error: "invalid_grant",
        error_description: "Authorization code does not match client or redirect_uri",
      },
    };
  }

  if (!verifyPkceS256(input.codeVerifier, authCode.codeChallenge)) {
    return {
      ok: false,
      status: 400,
      error: {
        error: "invalid_grant",
        error_description: "PKCE code_verifier verification failed",
      },
    };
  }

  if (input.resource && !isValidResourceForServer(input.resource, input.origin)) {
    return {
      ok: false,
      status: 400,
      error: {
        error: "invalid_grant",
        error_description: "Requested resource does not match this MCP server",
      },
    };
  }

  if (authCode.user.role !== "ADMIN" && authCode.user.role !== "SUPER_ADMIN") {
    return {
      ok: false,
      status: 401,
      error: {
        error: "access_denied",
        error_description: "Admin role is required",
      },
    };
  }

  // Atomically mark authorization code consumed to prevent replay races
  const consumed = await db.mcpOAuthCode.updateMany({
    where: { id: authCode.id, consumedAt: null },
    data: { consumedAt: now },
  });
  if (consumed.count !== 1) {
    return {
      ok: false,
      status: 400,
      error: {
        error: "invalid_grant",
        error_description: "Authorization code was already consumed",
      },
    };
  }

  const accessToken = generateOpaqueToken("mcp_at_", 32);
  const refreshToken = generateOpaqueToken("mcp_rt_", 32);

  await db.mcpConnection.create({
    data: {
      userId: authCode.userId,
      clientId: client.clientId,
      name: client.clientName,
      kind: "OAUTH",
      scope: authCode.scope || MCP_SCOPE,
      resource:
        normalizeResourceUri(input.resource) ??
        authCode.resource ??
        normalizeResourceUri(getMcpResourceUrl(input.origin)),
      accessTokenHash: hashOpaqueSecret(accessToken),
      accessTokenExpiresAt: new Date(
        now.getTime() + OAUTH_ACCESS_TOKEN_TTL_SECONDS * 1000,
      ),
      refreshTokenHash: hashOpaqueSecret(refreshToken),
      refreshTokenExpiresAt: new Date(now.getTime() + OAUTH_REFRESH_TOKEN_TTL_MS),
      lastUsedAt: now,
    },
  });

  return {
    ok: true,
    data: {
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: OAUTH_ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: refreshToken,
      scope: authCode.scope || MCP_SCOPE,
    },
  };
}

export async function rotateRefreshToken(input: {
  refreshToken: string;
  clientId: string | null;
  clientSecret: string | null;
  now?: Date;
}): Promise<
  | {
      ok: true;
      data: {
        access_token: string;
        token_type: "Bearer";
        expires_in: number;
        refresh_token: string;
        scope: string;
      };
    }
  | { ok: false; status: 400 | 401; error: OAuthErrorPayload }
> {
  const now = input.now ?? new Date();
  const refreshHash = hashOpaqueSecret(input.refreshToken);

  const connection = await db.mcpConnection.findUnique({
    where: { refreshTokenHash: refreshHash },
    include: {
      client: true,
      user: { select: { id: true, role: true } },
    },
  });

  if (
    !connection ||
    connection.kind !== "OAUTH" ||
    connection.revokedAt !== null ||
    (connection.refreshTokenExpiresAt && connection.refreshTokenExpiresAt <= now)
  ) {
    return {
      ok: false,
      status: 400,
      error: {
        error: "invalid_grant",
        error_description: "Refresh token is invalid, expired, or revoked",
      },
    };
  }

  if (input.clientId && connection.clientId && input.clientId !== connection.clientId) {
    return {
      ok: false,
      status: 401,
      error: {
        error: "invalid_client",
        error_description: "Refresh token was issued to a different client",
      },
    };
  }

  if (
    connection.client &&
    !verifyClientSecretIfRequired(connection.client, input.clientSecret)
  ) {
    return {
      ok: false,
      status: 401,
      error: {
        error: "invalid_client",
        error_description: "Invalid OAuth client secret",
      },
    };
  }

  if (connection.user.role !== "ADMIN" && connection.user.role !== "SUPER_ADMIN") {
    return {
      ok: false,
      status: 401,
      error: {
        error: "access_denied",
        error_description: "Admin role is required",
      },
    };
  }

  const nextAccessToken = generateOpaqueToken("mcp_at_", 32);
  const nextRefreshToken = generateOpaqueToken("mcp_rt_", 32);

  const rotated = await db.mcpConnection.updateMany({
    where: {
      id: connection.id,
      refreshTokenHash: refreshHash,
      revokedAt: null,
    },
    data: {
      accessTokenHash: hashOpaqueSecret(nextAccessToken),
      accessTokenExpiresAt: new Date(
        now.getTime() + OAUTH_ACCESS_TOKEN_TTL_SECONDS * 1000,
      ),
      refreshTokenHash: hashOpaqueSecret(nextRefreshToken),
      refreshTokenExpiresAt: new Date(now.getTime() + OAUTH_REFRESH_TOKEN_TTL_MS),
      lastUsedAt: now,
    },
  });

  if (rotated.count !== 1) {
    return {
      ok: false,
      status: 400,
      error: {
        error: "invalid_grant",
        error_description: "Refresh token was already rotated or revoked",
      },
    };
  }

  return {
    ok: true,
    data: {
      access_token: nextAccessToken,
      token_type: "Bearer",
      expires_in: OAUTH_ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: nextRefreshToken,
      scope: connection.scope || MCP_SCOPE,
    },
  };
}

export async function revokeMcpToken(rawToken: string): Promise<boolean> {
  if (!rawToken) return false;
  const tokenHash = hashOpaqueSecret(rawToken);
  const result = await db.mcpConnection.updateMany({
    where: {
      revokedAt: null,
      OR: [{ accessTokenHash: tokenHash }, { refreshTokenHash: tokenHash }],
    },
    data: { revokedAt: new Date() },
  });
  return result.count > 0;
}

export async function verifyMcpBearerToken(
  request: Request,
  originOverride?: string,
): Promise<
  | { ok: true; actor: McpActor }
  | { ok: false; error: "missing_token" | "invalid_token"; description: string }
> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.toLowerCase().startsWith("bearer ")) {
    return {
      ok: false,
      error: "missing_token",
      description: "Missing Bearer access token",
    };
  }

  const token = authHeader.slice(7).trim();
  if (!token || token.length > 512) {
    return {
      ok: false,
      error: "invalid_token",
      description: "Malformed Bearer access token",
    };
  }

  const now = new Date();
  const tokenHash = hashOpaqueSecret(token);

  const connection = await db.mcpConnection.findUnique({
    where: { accessTokenHash: tokenHash },
    include: {
      user: {
        select: { id: true, email: true, name: true, role: true },
      },
    },
  });

  if (!connection || connection.revokedAt !== null) {
    return {
      ok: false,
      error: "invalid_token",
      description: "Access token is unknown or has been revoked",
    };
  }

  if (connection.accessTokenExpiresAt && connection.accessTokenExpiresAt <= now) {
    return {
      ok: false,
      error: "invalid_token",
      description: "Access token has expired",
    };
  }

  if (connection.user.role !== "ADMIN" && connection.user.role !== "SUPER_ADMIN") {
    return {
      ok: false,
      error: "invalid_token",
      description: "Associated account no longer holds admin privileges",
    };
  }

  const shouldTouchLastUsed =
    !connection.lastUsedAt ||
    now.getTime() - connection.lastUsedAt.getTime() > LAST_USED_THROTTLE_MS;
  if (shouldTouchLastUsed) {
    await db.mcpConnection
      .update({
        where: { id: connection.id },
        data: { lastUsedAt: now },
      })
      .catch(() => {});
  }

  const origin = originOverride ?? resolvePublicOrigin(request);

  return {
    ok: true,
    actor: {
      userId: connection.user.id,
      email: connection.user.email,
      name: connection.user.name,
      role: connection.user.role,
      connectionId: connection.id,
      connectionName: connection.name,
      scope: connection.scope || MCP_SCOPE,
      origin,
    },
  };
}
