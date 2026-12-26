import { readBoundedJson } from "@/lib/apiResponse";
import {
  buildOAuthCorsHeaders,
  registerDynamicOAuthClient,
} from "@/lib/mcpOAuth";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_DCR_BODY_BYTES = 8_192;

export async function POST(request: Request) {
  const corsHeaders = buildOAuthCorsHeaders("POST, OPTIONS", {
    "Cache-Control": "no-store",
    Pragma: "no-cache",
  });

  const bodyResult = await readBoundedJson<Record<string, unknown>>(
    request,
    MAX_DCR_BODY_BYTES,
  );
  if (!bodyResult.ok) {
    return NextResponse.json(
      {
        error: "invalid_client_metadata",
        error_description: "Invalid or oversized registration payload",
      },
      { status: 400, headers: corsHeaders },
    );
  }

  const body = bodyResult.data;
  const result = await registerDynamicOAuthClient({
    clientName: body.client_name,
    redirectUris: body.redirect_uris,
    tokenEndpointAuthMethod: body.token_endpoint_auth_method,
    grantTypes: body.grant_types,
  });

  if (!result.ok) {
    return NextResponse.json(result.error, {
      status: result.status,
      headers: corsHeaders,
    });
  }

  return NextResponse.json(result.data, {
    status: 201,
    headers: corsHeaders,
  });
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: buildOAuthCorsHeaders("POST, OPTIONS"),
  });
}
