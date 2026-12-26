import { REQUEST_BODY_LIMITS } from "@/lib/apiResponse";
import { createPlatformMcpServer } from "@/lib/mcp/server";
import {
  buildOAuthCorsHeaders,
  buildWwwAuthenticateHeader,
  getMcpResourceUrl,
  resolvePublicOrigin,
  verifyMcpBearerToken,
} from "@/lib/mcpOAuth";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_METHODS = "GET, POST, DELETE, OPTIONS";

function attachResponseHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  const cors = buildOAuthCorsHeaders(ALLOWED_METHODS);
  for (const [key, value] of Object.entries(cors)) {
    headers.set(key, value);
  }
  headers.set("Cache-Control", "private, no-store");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function handleMcpRequest(request: Request): Promise<Response> {
  const origin = resolvePublicOrigin(request);
  const auth = await verifyMcpBearerToken(request, origin);

  if (!auth.ok) {
    const isMissing = auth.error === "missing_token";
    return NextResponse.json(
      {
        error: isMissing ? "unauthorized" : auth.error,
        error_description: auth.description,
      },
      {
        status: 401,
        headers: {
          ...buildOAuthCorsHeaders(ALLOWED_METHODS),
          "WWW-Authenticate": isMissing
            ? buildWwwAuthenticateHeader(origin)
            : buildWwwAuthenticateHeader(origin, auth.error, auth.description),
          "Cache-Control": "private, no-store",
        },
      },
    );
  }

  const handler = createMcpHandler(
    () => createPlatformMcpServer(auth.actor),
    {
      maxRequestBodySize: REQUEST_BODY_LIMITS.adminPayload,
      responseMode: "auto",
      onerror: (err) => {
        console.error("[MCP] Handler error:", err);
      },
    },
  );

  const response = await handler.fetch(request, {
    authInfo: {
      token: auth.actor.connectionId,
      clientId: auth.actor.connectionId,
      scopes: auth.actor.scope.split(/\s+/).filter(Boolean),
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
      resource: new URL(getMcpResourceUrl(origin)),
    },
  });

  return attachResponseHeaders(response);
}

export async function POST(request: Request) {
  return handleMcpRequest(request);
}

export async function GET(request: Request) {
  return handleMcpRequest(request);
}

export async function DELETE(request: Request) {
  return handleMcpRequest(request);
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: buildOAuthCorsHeaders(ALLOWED_METHODS),
  });
}
