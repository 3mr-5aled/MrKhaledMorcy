import { getToken } from "next-auth/jwt";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

export async function proxy(request: NextRequest) {
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  const isAdminRoute = request.nextUrl.pathname.startsWith("/admin");
  const isApiAdminRoute =
    request.nextUrl.pathname.startsWith("/api/") &&
    (request.method === "POST" ||
      request.method === "PUT" ||
      request.method === "DELETE") &&
    !request.nextUrl.pathname.startsWith("/api/auth") &&
    !request.nextUrl.pathname.startsWith("/api/cron") &&
    !request.nextUrl.pathname.startsWith("/api/sessions/redeem") &&
    !request.nextUrl.pathname.startsWith("/api/quiz-public") &&
    !request.nextUrl.pathname.startsWith("/api/register");

  if (isAdminRoute || isApiAdminRoute) {
    if (!token) {
      if (isAdminRoute) {
        const url = new URL("/gatekeeper", request.url);
        url.searchParams.set("callbackUrl", encodeURI(request.url));
        return NextResponse.redirect(url);
      }
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // SECURITY: Check if user has ADMIN role
    if (token.role !== "ADMIN" && token.role !== "SUPER_ADMIN") {
      if (isAdminRoute) {
        return NextResponse.redirect(new URL("/gatekeeper", request.url));
      }
      return NextResponse.json(
        { error: "Forbidden: Admin access required" },
        { status: 403 },
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/:path*"],
};
