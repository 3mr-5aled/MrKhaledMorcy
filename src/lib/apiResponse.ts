import { authOptions } from "@/lib/auth";
import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import type { ZodIssue } from "zod";

/** Returns a typed 200/201 JSON response. */
export function apiSuccess<T>(data: T, status: 200 | 201 = 200): NextResponse {
  return NextResponse.json(data, { status });
}

/** Returns a JSON error response. */
export function apiError(
  message: string,
  status: 400 | 401 | 403 | 404 | 409 | 500 = 500,
): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

/** Returns a 400 response using the first Zod issue message. */
export function apiValidationError(issues: ZodIssue[]): NextResponse {
  return NextResponse.json(
    { error: issues[0]?.message || "بيانات غير صالحة", details: issues },
    { status: 400 },
  );
}

/** Returns the current session or null. Caller checks for null. */
export async function getAuthSession() {
  return getServerSession(authOptions);
}

/** Returns a pre-built 401 Unauthorized response. */
export function unauthorizedResponse(): NextResponse {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}
