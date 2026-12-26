import {
  buildAuthorizationServerMetadata,
  buildOAuthCorsHeaders,
  resolvePublicOrigin,
} from "@/lib/mcpOAuth";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = resolvePublicOrigin(request);
  return NextResponse.json(buildAuthorizationServerMetadata(origin), {
    status: 200,
    headers: buildOAuthCorsHeaders("GET, OPTIONS", {
      "Cache-Control": "public, max-age=300",
    }),
  });
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: buildOAuthCorsHeaders("GET, OPTIONS"),
  });
}
