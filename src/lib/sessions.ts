import { randomInt } from "node:crypto";
import { formatEgyptDate } from "@/lib/dateUtils";
import { db } from "@/lib/db";

const LINK_OPEN_MINUTES = 20;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_RANDOM_LENGTH = 8;

export type LiveSessionStatus = "Upcoming" | "Live" | "Finished";

export interface SessionCheckInPayload {
  title: string;
  description: string | null;
  grade: string;
  sessionDateTime: Date;
  formattedSessionDateTime: string;
  status: LiveSessionStatus;
  sessionLink: string | null;
  whatsappLink: string | null;
}

export interface SessionCodeLookupRecord {
  id: string;
  sessionId: string;
  isRedeemed: boolean;
  session: {
    id: string;
    title: string;
    description: string | null;
    sessionLink: string;
    whatsappLink: string | null;
    sessionDateTime: Date;
    durationMinutes: number;
    grade: { name: string };
  };
}

export interface SessionRedeemStore {
  findByCode: (code: string) => Promise<SessionCodeLookupRecord | null>;
  claimAndRecordAttendance: (
    codeId: string,
    sessionId: string,
    now: Date,
  ) => Promise<boolean>;
}

export interface BatchCodeStore {
  insertMany: (
    rows: Array<{ sessionId: string; gradeId: string; code: string }>,
  ) => Promise<number>;
}

const defaultRedeemStore: SessionRedeemStore = {
  findByCode: (code) =>
    db.sessionCode.findUnique({
      where: { code },
      include: {
        session: {
          include: { grade: true },
        },
      },
    }),
  claimAndRecordAttendance: (codeId, sessionId, now) =>
    db.$transaction(async (tx) => {
      const updateResult = await tx.sessionCode.updateMany({
        where: { id: codeId, isRedeemed: false },
        data: { isRedeemed: true, redeemedAt: now },
      });
      if (updateResult.count !== 1) {
        return false;
      }
      await tx.sessionAttendance.create({
        data: { sessionId, codeId },
      });
      return true;
    }),
};

const defaultBatchCodeStore: BatchCodeStore = {
  insertMany: async (rows) => {
    const result = await db.sessionCode.createMany({
      data: rows,
      skipDuplicates: true,
    });
    return result.count;
  },
};

/** Evaluates Live Session status against one clock timestamp. */
export function getLiveSessionStatus(
  sessionDateTime: Date | string,
  durationMinutes: number,
  now: Date = new Date(),
): LiveSessionStatus {
  const startsAt =
    typeof sessionDateTime === "string"
      ? new Date(sessionDateTime)
      : sessionDateTime;
  const linkOpensAt = new Date(
    startsAt.getTime() - LINK_OPEN_MINUTES * 60 * 1000,
  );
  const finishesAt = new Date(startsAt.getTime() + durationMinutes * 60 * 1000);

  if (now < linkOpensAt) return "Upcoming";
  if (now <= finishesAt) return "Live";
  return "Finished";
}

/** Returns true when the Live Session meeting link may be revealed to students. */
export function canRevealSessionLink(
  sessionDateTime: Date | string,
  durationMinutes: number,
  now: Date = new Date(),
): boolean {
  return getLiveSessionStatus(sessionDateTime, durationMinutes, now) === "Live";
}

/** Computes attendance analytics from total and redeemed code counts. */
export function getSessionAnalytics(total: number, redeemed: number) {
  const unused = total - redeemed;
  const attendanceRate = total === 0 ? 0 : Math.round((redeemed / total) * 100);

  return {
    totalGenerated: total,
    redeemedCodes: redeemed,
    unusedCodes: unused,
    attendanceRate,
  };
}

/** Computes attendance analytics directly from an in-memory array of codes. */
export function computeCodesSummary(
  codes: Array<{ isRedeemed: boolean }>,
) {
  let redeemed = 0;
  for (const c of codes) {
    if (c.isRedeemed) redeemed += 1;
  }
  return getSessionAnalytics(codes.length, redeemed);
}

/** Extracts a short display suffix from a Live Session ID. */
export function getSessionNumber(id: string): string {
  const digits = id.replace(/\D/g, "");
  if (digits) return digits.slice(-3);
  return id.slice(-3).toUpperCase();
}

/** Generates a cryptographically random single-student Session Code string. */
export function generateCodeValue(
  sessionId: string,
  sessionSlug?: string | null,
): string {
  let randomPart = "";

  for (let index = 0; index < CODE_RANDOM_LENGTH; index += 1) {
    randomPart += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
  }

  const cleanSlug =
    sessionSlug && sessionSlug.trim() !== "" && sessionSlug !== "SESSION"
      ? sessionSlug
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, "")
          .slice(0, 10)
      : "";

  if (cleanSlug) {
    return `${cleanSlug}#${getSessionNumber(sessionId)}#${randomPart}`;
  }

  return `${getSessionNumber(sessionId)}#${randomPart}`;
}

/** Maps a Live Session DB record to an admin or student response payload. */
export function mapSessionForResponse<
  T extends {
    sessionDateTime: Date;
    durationMinutes: number;
    sessionLink?: string;
    _count?: { codes?: number; attendance?: number };
  },
>(
  session: T,
  options: { includeLink?: boolean; now?: Date } = {},
) {
  const total = session._count?.codes || 0;
  const redeemed = session._count?.attendance || 0;
  const analytics = getSessionAnalytics(total, redeemed);

  return {
    ...session,
    sessionLink: options.includeLink ? session.sessionLink : undefined,
    status: getLiveSessionStatus(
      session.sessionDateTime,
      session.durationMinutes,
      options.now,
    ),
    formattedSessionDateTime: formatEgyptDate(session.sessionDateTime),
    analytics,
  };
}

function buildCheckInPayload(
  liveSession: SessionCodeLookupRecord["session"],
  status: LiveSessionStatus,
): SessionCheckInPayload {
  return {
    title: liveSession.title,
    description: liveSession.description,
    grade: liveSession.grade.name,
    sessionDateTime: liveSession.sessionDateTime,
    formattedSessionDateTime: formatEgyptDate(liveSession.sessionDateTime),
    status,
    sessionLink: status === "Live" ? liveSession.sessionLink : null,
    whatsappLink: liveSession.whatsappLink,
  };
}

/**
 * Atomically checks in a student using a Session Code.
 * Uses a single clock timestamp and handles concurrent re-entry idempotently
 * while Upcoming or Live, returning 409 only when Finished.
 */
export async function redeemSessionCode(
  rawCode: string,
  options?: { now?: Date; store?: SessionRedeemStore },
): Promise<
  | { ok: true; data: SessionCheckInPayload }
  | { ok: false; status: 404 | 409; error: string }
> {
  const now = options?.now ?? new Date();
  const store = options?.store ?? defaultRedeemStore;
  const normalizedCode = rawCode.trim().toUpperCase();

  const sessionCode = await store.findByCode(normalizedCode);
  if (!sessionCode) {
    return { ok: false, status: 404, error: "الكود غير صحيح" };
  }

  const status = getLiveSessionStatus(
    sessionCode.session.sessionDateTime,
    sessionCode.session.durationMinutes,
    now,
  );

  if (status === "Finished") {
    return {
      ok: false,
      status: 409,
      error: sessionCode.isRedeemed
        ? "الكود تم استخدامه قبل كده والحصة انتهت"
        : "الحصة المباشرة انتهت بالفعل",
    };
  }

  if (!sessionCode.isRedeemed) {
    // Even if a concurrent request claims it first, Upcoming/Live re-entry remains valid
    await store.claimAndRecordAttendance(
      sessionCode.id,
      sessionCode.sessionId,
      now,
    );
  }

  return {
    ok: true,
    data: buildCheckInPayload(sessionCode.session, status),
  };
}

/**
 * Generates `count` unique Session Codes using set-based `createMany({ skipDuplicates: true })`
 * inside a bounded top-up loop (eliminating N+1 sequential `findUnique` queries).
 */
export async function generateUniqueSessionCodes(
  input: {
    sessionId: string;
    gradeId: string;
    sessionSlug?: string | null;
    count: number;
    maxPasses?: number;
  },
  store: BatchCodeStore = defaultBatchCodeStore,
): Promise<{ ok: true; created: number } | { ok: false; error: string }> {
  const maxPasses = input.maxPasses ?? 4;
  const seen = new Set<string>();
  let totalInserted = 0;

  for (let pass = 0; pass < maxPasses && totalInserted < input.count; pass++) {
    const needed = input.count - totalInserted;
    const batch: Array<{ sessionId: string; gradeId: string; code: string }> =
      [];

    let guard = 0;
    while (batch.length < needed && guard < needed * 10) {
      guard += 1;
      const code = generateCodeValue(input.sessionId, input.sessionSlug);
      if (seen.has(code)) continue;
      seen.add(code);
      batch.push({
        sessionId: input.sessionId,
        gradeId: input.gradeId,
        code,
      });
    }

    if (batch.length === 0) break;
    totalInserted += await store.insertMany(batch);
  }

  if (totalInserted < input.count) {
    return { ok: false, error: "تعذر إنشاء أكواد فريدة، حاول مرة أخرى" };
  }

  return { ok: true, created: totalInserted };
}
