import { createHash, timingSafeEqual } from "node:crypto";
import { authOptions } from "@/lib/auth";
import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { ZodError, type ZodIssue } from "zod";

export const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

/** Shared byte caps for JSON API request bodies. */
export const REQUEST_BODY_LIMITS = {
  smallPublic: 4_096, // 4 KB (eligibility, session code redeem)
  quizAttempt: 262_144, // 256 KB (student attempt submission)
  adminPayload: 1_048_576, // 1 MB (admin quiz authoring payloads)
} as const;

export interface SessionLike {
  user?: {
    id?: string | null;
    role?: string | null;
    email?: string | null;
    name?: string | null;
  } | null;
}

export interface AdminSession {
  user: {
    id: string;
    role: AdminRole;
    email?: string | null;
    name?: string | null;
  };
}

/** Returns a typed 200/201 JSON response. */
export function apiSuccess<T>(
  data: T,
  status: 200 | 201 = 200,
  headers?: HeadersInit,
): NextResponse {
  return NextResponse.json(data, { status, ...(headers ? { headers } : {}) });
}

/** Returns a JSON error response. */
export function apiError(
  message: string,
  status: 400 | 401 | 403 | 404 | 409 | 413 | 500 = 500,
): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Reads and parses a JSON request body while enforcing a hard byte limit.
 * Guards against oversized payload DoS attacks (including chunked requests without Content-Length).
 */
export async function readBoundedJson<T = unknown>(
  request: Request,
  maxBytes: number,
): Promise<
  { ok: true; data: T } | { ok: false; response: NextResponse }
> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return {
        ok: false,
        response: apiError("حجم البيانات المرسلة أكبر من الحد المسموح", 413),
      };
    }
  }

  let rawText = "";
  if (request.body) {
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let totalBytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          return {
            ok: false,
            response: apiError(
              "حجم البيانات المرسلة أكبر من الحد المسموح",
              413,
            ),
          };
        }
        rawText += decoder.decode(value, { stream: true });
      }
      rawText += decoder.decode();
    } catch {
      return {
        ok: false,
        response: apiError("تعذر قراءة البيانات المرسلة", 400),
      };
    }
  } else {
    rawText = await request.text();
    if (new TextEncoder().encode(rawText).byteLength > maxBytes) {
      return {
        ok: false,
        response: apiError("حجم البيانات المرسلة أكبر من الحد المسموح", 413),
      };
    }
  }

  try {
    return { ok: true, data: JSON.parse(rawText) as T };
  } catch {
    return {
      ok: false,
      response: apiError("صيغة البيانات المرسلة غير صالحة", 400),
    };
  }
}

/** Returns a 400 response using the first Zod issue message. */
export function apiValidationError(issues: ZodIssue[]): NextResponse {
  return NextResponse.json(
    { error: issues[0]?.message || "بيانات غير صالحة", details: issues },
    { status: 400 },
  );
}

/** Returns the current session or null. */
export async function getAuthSession(): Promise<SessionLike | null> {
  return getServerSession(authOptions);
}

/** Returns a pre-built 401 Unauthorized response. */
export function unauthorizedResponse(): NextResponse {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

/** Returns a pre-built 403 Forbidden response. */
export function forbiddenResponse(
  message = "Forbidden: Admin access required",
): NextResponse {
  return NextResponse.json({ error: message }, { status: 403 });
}

/** Type guard verifying that a session belongs to an authenticated admin or super admin. */
export function isAdminSession(
  session: SessionLike | null | undefined,
): session is AdminSession {
  if (!session?.user?.id) {
    return false;
  }
  const role = session.user.role;
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

/** Resolves and validates an admin session, returning 401/403 responses on failure. */
export async function requireAdminSession(
  resolveSession: () => Promise<SessionLike | null> = getAuthSession,
): Promise<
  | { ok: true; session: AdminSession }
  | { ok: false; response: NextResponse }
> {
  const session = await resolveSession();
  if (!session?.user?.id) {
    return { ok: false, response: unauthorizedResponse() };
  }
  if (!isAdminSession(session)) {
    return { ok: false, response: forbiddenResponse() };
  }
  return {
    ok: true,
    session: {
      user: {
        id: session.user.id,
        role: session.user.role,
        email: session.user.email,
        name: session.user.name,
      },
    },
  };
}

/** Verifies cron bearer authorization using constant-time digest comparison; returns an error response or null if valid. */
export function verifyCronRequest(
  request: Request,
  cronSecret: string | null | undefined = process.env.CRON_SECRET ?? null,
): NextResponse | null {
  if (!cronSecret) {
    console.error("[CRON] CRON_SECRET environment variable is not set");
    return apiError("Server configuration error", 500);
  }
  const authHeader = request.headers.get("authorization");
  if (!authHeader) {
    return apiError("Unauthorized", 401);
  }
  const expectedDigest = createHash("sha256")
    .update(`Bearer ${cronSecret}`, "utf8")
    .digest();
  const actualDigest = createHash("sha256")
    .update(authHeader, "utf8")
    .digest();
  if (!timingSafeEqual(expectedDigest, actualDigest)) {
    return apiError("Unauthorized", 401);
  }
  return null;
}

/** Maps Zod validation errors, common Prisma errors, and unexpected exceptions to uniform JSON responses. */
export function handleRouteError(
  error: unknown,
  fallbackMessage = "حدث خطأ غير متوقع",
): NextResponse {
  if (error instanceof ZodError) {
    return apiValidationError(error.issues);
  }
  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    const code = (error as { code: string }).code;
    if (code === "P2025") {
      return apiError("العنصر المطلوب غير موجود", 404);
    }
    if (code === "P2002") {
      return apiError("هذا السجل موجود بالفعل", 409);
    }
    if (code === "P2003") {
      return apiError("المرجع المرتبط غير موجود", 400);
    }
  }
  console.error(fallbackMessage, error);
  return apiError(fallbackMessage, 500);
}

/** Wraps an admin route handler with session/role enforcement and error handling. */
export function withAdminGuard<TCtx = unknown>(
  handler: (
    request: Request,
    ctx: TCtx,
    session: AdminSession,
  ) => Promise<Response>,
  options?: {
    errorMessage?: string;
    resolveSession?: () => Promise<SessionLike | null>;
  },
): (request: Request, ctx: TCtx) => Promise<Response> {
  return async (request: Request, ctx: TCtx): Promise<Response> => {
    const auth = await requireAdminSession(options?.resolveSession);
    if (!auth.ok) {
      return auth.response;
    }
    try {
      return await handler(request, ctx, auth.session);
    } catch (error) {
      return handleRouteError(error, options?.errorMessage);
    }
  };
}

/** Wraps a cron route handler with CRON_SECRET verification and error handling. */
export function withCronGuard(
  handler: (request: Request) => Promise<Response>,
  options?: {
    errorMessage?: string;
    getCronSecret?: () => string | undefined;
  },
): (request: Request) => Promise<Response> {
  return async (request: Request): Promise<Response> => {
    const secret = options?.getCronSecret
      ? (options.getCronSecret() ?? null)
      : (process.env.CRON_SECRET ?? null);
    const authError = verifyCronRequest(request, secret);
    if (authError) {
      return authError;
    }
    try {
      return await handler(request);
    } catch (error) {
      return handleRouteError(error, options?.errorMessage);
    }
  };
}
