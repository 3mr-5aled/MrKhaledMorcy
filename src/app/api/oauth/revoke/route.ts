import { buildOAuthCorsHeaders, revokeMcpToken } from "@/lib/mcpOAuth";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REVOKE_BODY_BYTES = 4_096;

export async function POST(request: Request) {
  const headers = buildOAuthCorsHeaders("POST, OPTIONS", {
    "Cache-Control": "no-store",
    Pragma: "no-cache",
  });

  const rawText = await request.text();
  if (Buffer.byteLength(rawText, "utf8") > MAX_REVOKE_BODY_BYTES) {
    return NextResponse.json(
      { error: "invalid_request", error_description: "Payload too large" },
      { status: 400, headers },
    );
  }

  let token: string | null = null;
  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("application/json")) {
    try {
      const body = JSON.parse(rawText) as { token?: unknown };
      token = typeof body.token === "string" ? body.token.trim() : null;
    } catch {
      token = null;
    }
  } else {
    const params = new URLSearchParams(rawText);
    token = params.get("token")?.trim() || null;
  }

  // Per RFC 7009, always respond 200 OK even if the token is unknown/already revoked
  if (token) {
    await revokeMcpToken(token).catch(() => {});
  }

  return new NextResponse(null, { status: 200, headers });
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: buildOAuthCorsHeaders("POST, OPTIONS"),
  });
}
