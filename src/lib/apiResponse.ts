import { authOptions } from "@/lib/auth";
import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { ZodError, type ZodIssue } from "zod";

export const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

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

/** Verifies cron bearer authorization; returns an error response or null if valid. */
export function verifyCronRequest(
  request: Request,
  cronSecret: string | null | undefined = process.env.CRON_SECRET ?? null,
): NextResponse | null {
  if (!cronSecret) {
    console.error("[CRON] CRON_SECRET environment variable is not set");
    return apiError("Server configuration error", 500);
  }
  const authHeader = request.headers.get("authorization");
  if (!authHeader || authHeader !== `Bearer ${cronSecret}`) {
    return apiError("Unauthorized", 401);
  }
  return null;
}

/** Maps Zod validation errors and unexpected exceptions to uniform JSON responses. */
export function handleRouteError(
  error: unknown,
  fallbackMessage = "حدث خطأ غير متوقع",
): NextResponse {
  if (error instanceof ZodError) {
    return apiValidationError(error.issues);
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
