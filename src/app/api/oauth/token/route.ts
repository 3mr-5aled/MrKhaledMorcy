import {
  buildOAuthCorsHeaders,
  exchangeAuthorizationCode,
  parseClientCredentials,
  resolvePublicOrigin,
  rotateRefreshToken,
} from "@/lib/mcpOAuth";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_TOKEN_BODY_BYTES = 16_384;

async function parseTokenBody(
  request: Request,
): Promise<Record<string, string | undefined> | null> {
  const contentLength = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_TOKEN_BODY_BYTES) {
    return null;
  }

  const rawText = await request.text();
  if (Buffer.byteLength(rawText, "utf8") > MAX_TOKEN_BODY_BYTES) {
    return null;
  }

  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("application/json")) {
    try {
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const out: Record<string, string | undefined> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string") out[k] = v;
      }
      return out;
    } catch {
      return null;
    }
  }

  const params = new URLSearchParams(rawText);
  const out: Record<string, string | undefined> = {};
  params.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

export async function POST(request: Request) {
  const headers = buildOAuthCorsHeaders("POST, OPTIONS", {
    "Cache-Control": "no-store",
    Pragma: "no-cache",
  });

  const body = await parseTokenBody(request);
  if (!body) {
    return NextResponse.json(
      {
        error: "invalid_request",
        error_description: "Malformed or oversized token request body",
      },
      { status: 400, headers },
    );
  }

  const creds = parseClientCredentials(request, body);
  if (!creds.ok) {
    return NextResponse.json(creds.error, {
      status: creds.error.error === "invalid_client" ? 401 : 400,
      headers,
    });
  }

  const grantType = body.grant_type?.trim();
  const origin = resolvePublicOrigin(request);

  if (grantType === "authorization_code") {
    const code = body.code?.trim();
    const codeVerifier = body.code_verifier?.trim();
    const redirectUri = body.redirect_uri?.trim();

    if (!code || !codeVerifier || !redirectUri || !creds.clientId) {
      return NextResponse.json(
        {
          error: "invalid_request",
          error_description:
            "Missing required parameters: client_id, code, code_verifier, redirect_uri",
        },
        { status: 400, headers },
      );
    }

    const exchanged = await exchangeAuthorizationCode({
      code,
      codeVerifier,
      redirectUri,
      clientId: creds.clientId,
      clientSecret: creds.clientSecret,
      resource: body.resource ?? null,
      origin,
    });

    if (!exchanged.ok) {
      return NextResponse.json(exchanged.error, {
        status: exchanged.status,
        headers,
      });
    }

    return NextResponse.json(exchanged.data, { status: 200, headers });
  }

  if (grantType === "refresh_token") {
    const refreshToken = body.refresh_token?.trim();
    if (!refreshToken) {
      return NextResponse.json(
        {
          error: "invalid_request",
          error_description: "Missing required parameter: refresh_token",
        },
        { status: 400, headers },
      );
    }

    const rotated = await rotateRefreshToken({
      refreshToken,
      clientId: creds.clientId,
      clientSecret: creds.clientSecret,
    });

    if (!rotated.ok) {
      return NextResponse.json(rotated.error, {
        status: rotated.status,
        headers,
      });
    }

    return NextResponse.json(rotated.data, { status: 200, headers });
  }

  return NextResponse.json(
    {
      error: "unsupported_grant_type",
      error_description:
        "Supported grant types are authorization_code and refresh_token",
    },
    { status: 400, headers },
  );
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: buildOAuthCorsHeaders("POST, OPTIONS"),
  });
}
