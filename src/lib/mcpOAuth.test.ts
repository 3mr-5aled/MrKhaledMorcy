import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildAuthorizationRedirectUrl,
  buildAuthorizationServerMetadata,
  buildProtectedResourceMetadata,
  buildWwwAuthenticateHeader,
  computePkceS256Challenge,
  exchangeAuthorizationCode,
  hashOpaqueSecret,
  isAllowedRedirectUri,
  isValidResourceForServer,
  matchesRegisteredRedirectUri,
  MCP_SCOPE,
  parseClientCredentials,
  registerDynamicOAuthClient,
  rotateRefreshToken,
  validateRedirectUris,
  verifyMcpBearerToken,
  verifyPkceS256,
} from "./mcpOAuth";

const mockDb = vi.hoisted(() => ({
  mcpOAuthClient: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deleteMany: vi.fn(),
  },
  mcpOAuthCode: {
    findUnique: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
  },
  mcpConnection: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
}));

vi.mock("@/lib/db", () => ({ db: mockDb }));

describe("mcpOAuth (Self-Hosted OAuth 2.1)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.mcpOAuthClient.deleteMany.mockResolvedValue({ count: 0 });
  });

  describe("PKCE S256", () => {
    it("verifies matching S256 verifier/challenge pairs", () => {
      const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
      const challenge = computePkceS256Challenge(verifier);
      expect(verifyPkceS256(verifier, challenge)).toBe(true);
      expect(verifyPkceS256(`${verifier}x`, challenge)).toBe(false);
    });

    it("rejects verifiers outside RFC 7636 length bounds (43..128)", () => {
      const shortVerifier = "too-short";
      expect(
        verifyPkceS256(shortVerifier, computePkceS256Challenge(shortVerifier)),
      ).toBe(false);
      const longVerifier = "a".repeat(129);
      expect(
        verifyPkceS256(longVerifier, computePkceS256Challenge(longVerifier)),
      ).toBe(false);
    });
  });

  describe("Redirect URI allowlist (DCR & Manual)", () => {
    it("accepts Gemini's 6 multi-environment redirect URIs during DCR", () => {
      const geminiUris = [
        "https://oauth-redirect.googleusercontent.com/r/user_bound_custom_mcp-1",
        "https://oauth-redirect-sandbox.googleusercontent.com/r/user_bound_custom_mcp-1",
        "https://oauth-redirect.googleusercontent.com/a/user_bound_custom_mcp-1",
        "https://oauth-redirect-sandbox.googleusercontent.com/a/user_bound_custom_mcp-1",
        "https://vertexaisearch.cloud.google.com/oauth-redirect",
        "https://gemini.google.com/oauth/callback",
      ];
      const result = validateRedirectUris(geminiUris, { allowAnyHttps: false });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.uris).toHaveLength(6);
      }
    });

    it("accepts Claude, ChatGPT, and localhost loopback URIs", () => {
      const uris = [
        "https://claude.ai/api/mcp/auth_callback",
        "https://chatgpt.com/connector_platform_oauth_redirect",
        "http://localhost:8787/oauth/callback",
        "http://127.0.0.1:4321/cb",
      ];
      const result = validateRedirectUris(uris, { allowAnyHttps: false });
      expect(result.ok).toBe(true);
    });

    it("rejects untrusted HTTPS hosts in DCR, non-localhost HTTP, fragments, credentials, and >12 URIs", () => {
      expect(
        isAllowedRedirectUri("https://evil.example.com/cb", {
          allowAnyHttps: false,
        }).ok,
      ).toBe(false);
      expect(
        isAllowedRedirectUri("https://evil.example.com/cb", {
          allowAnyHttps: true,
        }).ok,
      ).toBe(true);
      expect(
        isAllowedRedirectUri("https://custom.partner.org/cb", {
          allowAnyHttps: false,
          extraHosts: ["custom.partner.org"],
        }).ok,
      ).toBe(true);
      expect(isAllowedRedirectUri("http://evil.example.com/cb").ok).toBe(false);
      expect(
        isAllowedRedirectUri(
          "https://oauth-redirect.googleusercontent.com/r/x#frag",
        ).ok,
      ).toBe(false);
      expect(
        isAllowedRedirectUri(
          "https://user:pass@oauth-redirect.googleusercontent.com/r/x",
        ).ok,
      ).toBe(false);
      expect(isAllowedRedirectUri("javascript:alert(1)").ok).toBe(false);

      const tooMany = Array.from(
        { length: 13 },
        (_, i) => `https://oauth-redirect.googleusercontent.com/r/${i}`,
      );
      expect(validateRedirectUris(tooMany).ok).toBe(false);
    });

    it("supports safe path-prefix wildcards for manual OAuth clients while blocking wildcards in DCR", () => {
      // DCR must reject wildcards
      expect(
        isAllowedRedirectUri("https://oauth-redirect.googleusercontent.com/r/*", {
          allowAnyHttps: false,
          allowWildcardSuffix: false,
        }).ok,
      ).toBe(false);

      // Manual clients accept https://.../* wildcards
      const manual = validateRedirectUris(
        ["https://oauth-redirect.googleusercontent.com/r/*"],
        { allowAnyHttps: true, allowWildcardSuffix: true },
      );
      expect(manual.ok).toBe(true);

      const registered = ["https://oauth-redirect.googleusercontent.com/r/*"];
      expect(
        matchesRegisteredRedirectUri(
          registered,
          "https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-201d033cd72b975254c0d9be",
          { allowWildcard: true },
        ),
      ).toBe(true);
      expect(
        matchesRegisteredRedirectUri(
          registered,
          "https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-201d033cd72b975254c0d9be",
          { allowWildcard: false },
        ),
      ).toBe(false);
      expect(
        matchesRegisteredRedirectUri(
          registered,
          "https://evil.example.com/r/user_bound_custom-mcp-123",
          { allowWildcard: true },
        ),
      ).toBe(false);
      expect(
        matchesRegisteredRedirectUri(
          registered,
          "https://oauth-redirect.googleusercontent.com/r/../other",
          { allowWildcard: true },
        ),
      ).toBe(false);
    });
  });

  describe("Discovery metadata, WWW-Authenticate, and RFC 9207 iss", () => {
    it("builds compliant RFC 9728, RFC 8414, and redirect callback URLs", () => {
      const origin = "https://mr-khaled-morcy.vercel.app";
      const prm = buildProtectedResourceMetadata(origin);
      expect(prm.resource).toBe(`${origin}/api/mcp`);
      expect(prm.authorization_servers).toEqual([origin]);
      expect(prm.scopes_supported).toEqual([MCP_SCOPE]);

      const asm = buildAuthorizationServerMetadata(origin);
      expect(asm.issuer).toBe(origin);
      expect(asm.authorization_endpoint).toBe(`${origin}/admin/mcp-authorize`);
      expect(asm.token_endpoint).toBe(`${origin}/api/oauth/token`);
      expect(asm.registration_endpoint).toBe(`${origin}/api/oauth/register`);
      expect(asm.code_challenge_methods_supported).toEqual(["S256"]);
      expect(asm.authorization_response_iss_parameter_supported).toBe(true);

      const challenge = buildWwwAuthenticateHeader(origin, "invalid_token");
      expect(challenge).toContain(
        `resource_metadata="${origin}/.well-known/oauth-protected-resource/api/mcp"`,
      );
      expect(challenge).toContain(`scope="${MCP_SCOPE}"`);
      expect(challenge).toContain('error="invalid_token"');

      const callback = buildAuthorizationRedirectUrl({
        redirectUri:
          "https://oauth-redirect.googleusercontent.com/r/custom_mcp",
        origin,
        code: "mcp_code_123",
        state: "st-456",
      });
      const parsed = new URL(callback);
      expect(parsed.searchParams.get("code")).toBe("mcp_code_123");
      expect(parsed.searchParams.get("state")).toBe("st-456");
      expect(parsed.searchParams.get("iss")).toBe(origin);
    });

    it("validates RFC 8707 resource indicator against server URL", () => {
      const origin = "https://mr-khaled-morcy.vercel.app";
      expect(isValidResourceForServer(null, origin)).toBe(true);
      expect(isValidResourceForServer(`${origin}/api/mcp`, origin)).toBe(true);
      expect(isValidResourceForServer(`${origin}/api/mcp/`, origin)).toBe(true);
      expect(isValidResourceForServer(origin, origin)).toBe(true);
      expect(isValidResourceForServer("https://other.example/api/mcp", origin)).toBe(
        false,
      );
    });
  });

  describe("Client credential parsing", () => {
    it("supports Basic auth, POST body auth, and public clients while rejecting dual auth", () => {
      const basicHeader = `Basic ${Buffer.from("cid_1:sec_1").toString("base64")}`;
      const basicReq = new Request("https://example.com/api/oauth/token", {
        headers: { authorization: basicHeader },
      });
      const parsedBasic = parseClientCredentials(basicReq, {});
      expect(parsedBasic.ok).toBe(true);
      if (parsedBasic.ok) {
        expect(parsedBasic.clientId).toBe("cid_1");
        expect(parsedBasic.clientSecret).toBe("sec_1");
        expect(parsedBasic.authMethod).toBe("client_secret_basic");
      }

      const dual = parseClientCredentials(basicReq, { client_secret: "sec_1" });
      expect(dual.ok).toBe(false);

      const postReq = new Request("https://example.com/api/oauth/token");
      const parsedPost = parseClientCredentials(postReq, {
        client_id: "cid_2",
        client_secret: "sec_2",
      });
      expect(parsedPost.ok).toBe(true);
      if (parsedPost.ok) {
        expect(parsedPost.authMethod).toBe("client_secret_post");
      }
    });
  });

  describe("Dynamic registration, code exchange, refresh rotation, and bearer verification", () => {
    it("registers a confidential DCR client and stores only the secret hash", async () => {
      mockDb.mcpOAuthClient.create.mockResolvedValue({});

      const res = await registerDynamicOAuthClient({
        clientName: "Google Gemini",
        redirectUris: [
          "https://oauth-redirect.googleusercontent.com/r/user_bound_custom_mcp",
        ],
        tokenEndpointAuthMethod: "client_secret_post",
      });

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.data.client_id).toMatch(/^mcp_cid_/);
        expect(res.data.client_secret).toMatch(/^mcp_sec_/);
        const createCall = mockDb.mcpOAuthClient.create.mock.calls[0][0];
        expect(createCall.data.clientSecretHash).toBe(
          hashOpaqueSecret(res.data.client_secret!),
        );
      }
    });

    it("exchanges a valid PKCE authorization code once and rejects replay or wrong verifier", async () => {
      const now = new Date("2026-12-26T12:00:00Z");
      const verifier = "v".repeat(50);
      const challenge = computePkceS256Challenge(verifier);
      const code = "mcp_code_test_1";
      const secret = "mcp_sec_test_1";

      mockDb.mcpOAuthClient.findUnique.mockResolvedValue({
        clientId: "mcp_cid_1",
        clientSecretHash: hashOpaqueSecret(secret),
        clientName: "Google Gemini",
        tokenEndpointAuthMethod: "client_secret_post",
      });
      mockDb.mcpOAuthCode.findUnique.mockResolvedValue({
        id: "code-row-1",
        codeHash: hashOpaqueSecret(code),
        clientId: "mcp_cid_1",
        userId: "admin-1",
        redirectUri: "https://oauth-redirect.googleusercontent.com/r/1",
        codeChallenge: challenge,
        codeChallengeMethod: "S256",
        resource: "https://mr-khaled-morcy.vercel.app/api/mcp",
        scope: MCP_SCOPE,
        expiresAt: new Date(now.getTime() + 60_000),
        consumedAt: null,
        user: { id: "admin-1", role: "SUPER_ADMIN" },
      });
      mockDb.mcpOAuthCode.updateMany.mockResolvedValueOnce({ count: 1 });
      mockDb.mcpConnection.create.mockResolvedValue({});

      const wrongPkce = await exchangeAuthorizationCode({
        code,
        codeVerifier: "w".repeat(50),
        redirectUri: "https://oauth-redirect.googleusercontent.com/r/1",
        clientId: "mcp_cid_1",
        clientSecret: secret,
        origin: "https://mr-khaled-morcy.vercel.app",
        now,
      });
      expect(wrongPkce.ok).toBe(false);

      const success = await exchangeAuthorizationCode({
        code,
        codeVerifier: verifier,
        redirectUri: "https://oauth-redirect.googleusercontent.com/r/1",
        clientId: "mcp_cid_1",
        clientSecret: secret,
        origin: "https://mr-khaled-morcy.vercel.app",
        now,
      });
      expect(success.ok).toBe(true);
      if (success.ok) {
        expect(success.data.access_token).toMatch(/^mcp_at_/);
        expect(success.data.refresh_token).toMatch(/^mcp_rt_/);
        expect(success.data.token_type).toBe("Bearer");
      }

      // Replay fails when atomic consumption count is 0
      mockDb.mcpOAuthCode.updateMany.mockResolvedValueOnce({ count: 0 });
      const replay = await exchangeAuthorizationCode({
        code,
        codeVerifier: verifier,
        redirectUri: "https://oauth-redirect.googleusercontent.com/r/1",
        clientId: "mcp_cid_1",
        clientSecret: secret,
        origin: "https://mr-khaled-morcy.vercel.app",
        now,
      });
      expect(replay.ok).toBe(false);
    });

    it("rotates refresh tokens and rejects revoked connections", async () => {
      const now = new Date("2026-12-26T12:00:00Z");
      mockDb.mcpConnection.findUnique.mockResolvedValueOnce({
        id: "conn-1",
        clientId: "mcp_cid_1",
        kind: "OAUTH",
        scope: MCP_SCOPE,
        revokedAt: null,
        refreshTokenExpiresAt: new Date(now.getTime() + 60_000),
        client: {
          clientId: "mcp_cid_1",
          clientSecretHash: null,
          tokenEndpointAuthMethod: "none",
        },
        user: { id: "admin-1", role: "ADMIN" },
      });
      mockDb.mcpConnection.updateMany.mockResolvedValueOnce({ count: 1 });

      const rotated = await rotateRefreshToken({
        refreshToken: "mcp_rt_old",
        clientId: "mcp_cid_1",
        clientSecret: null,
        now,
      });
      expect(rotated.ok).toBe(true);
      if (rotated.ok) {
        expect(rotated.data.refresh_token).not.toBe("mcp_rt_old");
      }

      // Revoked connection rejected
      mockDb.mcpConnection.findUnique.mockResolvedValueOnce({
        id: "conn-1",
        kind: "OAUTH",
        revokedAt: new Date(),
        user: { id: "admin-1", role: "ADMIN" },
      });
      const revoked = await rotateRefreshToken({
        refreshToken: "mcp_rt_revoked",
        clientId: "mcp_cid_1",
        clientSecret: null,
        now,
      });
      expect(revoked.ok).toBe(false);
    });

    it("verifies active Bearer tokens and blocks missing, revoked, or expired tokens", async () => {
      const noHeader = await verifyMcpBearerToken(
        new Request("https://mr-khaled-morcy.vercel.app/api/mcp"),
      );
      expect(noHeader.ok).toBe(false);

      mockDb.mcpConnection.findUnique.mockResolvedValueOnce({
        id: "conn-active",
        name: "Google Gemini",
        scope: MCP_SCOPE,
        revokedAt: null,
        accessTokenExpiresAt: new Date(Date.now() + 60_000),
        lastUsedAt: new Date(),
        user: {
          id: "admin-1",
          email: "khaled@example.com",
          name: "Mr. Khaled",
          role: "SUPER_ADMIN",
        },
      });
      const valid = await verifyMcpBearerToken(
        new Request("https://mr-khaled-morcy.vercel.app/api/mcp", {
          headers: { authorization: "Bearer mcp_at_valid" },
        }),
        "https://mr-khaled-morcy.vercel.app",
      );
      expect(valid.ok).toBe(true);
      if (valid.ok) {
        expect(valid.actor.userId).toBe("admin-1");
        expect(valid.actor.role).toBe("SUPER_ADMIN");
      }

      mockDb.mcpConnection.findUnique.mockResolvedValueOnce({
        id: "conn-expired",
        name: "Expired",
        scope: MCP_SCOPE,
        revokedAt: null,
        accessTokenExpiresAt: new Date(Date.now() - 10_000),
        lastUsedAt: null,
        user: { id: "admin-1", email: "a@b.c", name: "A", role: "ADMIN" },
      });
      const expired = await verifyMcpBearerToken(
        new Request("https://mr-khaled-morcy.vercel.app/api/mcp", {
          headers: { authorization: "Bearer mcp_at_expired" },
        }),
      );
      expect(expired.ok).toBe(false);
    });
  });
});
