import { describe, expect, it } from "vitest";
import {
  canRevealSessionLink,
  computeCodesSummary,
  generateUniqueSessionCodes,
  getLiveSessionStatus,
  redeemSessionCode,
  type SessionCodeLookupRecord,
} from "./sessions";

const SESSION_START = new Date("2026-12-15T18:00:00.000Z");

describe("Live Session Access & Code Lifecycle", () => {
  describe("getLiveSessionStatus & canRevealSessionLink", () => {
    it("opens link exactly 20 minutes before sessionDateTime and finishes after duration", () => {
      const beforeOpen = new Date("2026-12-15T17:39:59.000Z");
      const atOpen = new Date("2026-12-15T17:40:00.000Z");
      const atEnd = new Date("2026-12-15T20:00:00.000Z");
      const afterEnd = new Date("2026-12-15T20:00:01.000Z");

      expect(getLiveSessionStatus(SESSION_START, 120, beforeOpen)).toBe(
        "Upcoming",
      );
      expect(canRevealSessionLink(SESSION_START, 120, beforeOpen)).toBe(false);

      expect(getLiveSessionStatus(SESSION_START, 120, atOpen)).toBe("Live");
      expect(canRevealSessionLink(SESSION_START, 120, atOpen)).toBe(true);

      expect(getLiveSessionStatus(SESSION_START, 120, atEnd)).toBe("Live");
      expect(getLiveSessionStatus(SESSION_START, 120, afterEnd)).toBe(
        "Finished",
      );
      expect(canRevealSessionLink(SESSION_START, 120, afterEnd)).toBe(false);
    });
  });

  describe("redeemSessionCode", () => {
    const baseRecord: SessionCodeLookupRecord = {
      id: "code-1",
      sessionId: "sess-1",
      isRedeemed: false,
      session: {
        id: "sess-1",
        title: "Revision 1",
        description: null,
        sessionLink: "https://zoom.us/j/123",
        whatsappLink: null,
        sessionDateTime: SESSION_START,
        durationMinutes: 120,
        grade: { name: "ثالثة ثانوي" },
      },
    };

    it("returns 404 when code is not found", async () => {
      const res = await redeemSessionCode("missing", {
        now: new Date("2026-12-15T18:05:00.000Z"),
        store: {
          findByCode: async () => null,
          claimAndRecordAttendance: async () => false,
        },
      });
      expect(res).toEqual({
        ok: false,
        status: 404,
        error: "الكود غير صحيح",
      });
    });

    it("records attendance on first check-in and reveals link when Live", async () => {
      let claimed = false;
      const res = await redeemSessionCode(" rev#123#abc ", {
        now: new Date("2026-12-15T17:45:00.000Z"),
        store: {
          findByCode: async (code) => {
            expect(code).toBe("REV#123#ABC");
            return baseRecord;
          },
          claimAndRecordAttendance: async () => {
            claimed = true;
            return true;
          },
        },
      });
      expect(claimed).toBe(true);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.data.status).toBe("Live");
        expect(res.data.sessionLink).toBe("https://zoom.us/j/123");
      }
    });

    it("handles concurrent double-redemption idempotently while Upcoming or Live", async () => {
      const res = await redeemSessionCode("REV#123#ABC", {
        now: new Date("2026-12-15T17:00:00.000Z"),
        store: {
          findByCode: async () => baseRecord,
          // Simulate another tab winning the race
          claimAndRecordAttendance: async () => false,
        },
      });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.data.status).toBe("Upcoming");
        expect(res.data.sessionLink).toBeNull();
      }
    });

    it("returns 409 with accurate message depending on whether code was redeemed on Finished session", async () => {
      const redeemedRes = await redeemSessionCode("REV#123#ABC", {
        now: new Date("2026-12-15T21:00:00.000Z"),
        store: {
          findByCode: async () => ({ ...baseRecord, isRedeemed: true }),
          claimAndRecordAttendance: async () => false,
        },
      });
      expect(redeemedRes).toEqual({
        ok: false,
        status: 409,
        error: "الكود تم استخدامه قبل كده والحصة انتهت",
      });

      const unusedRes = await redeemSessionCode("REV#123#ABC", {
        now: new Date("2026-12-15T21:00:00.000Z"),
        store: {
          findByCode: async () => ({ ...baseRecord, isRedeemed: false }),
          claimAndRecordAttendance: async () => false,
        },
      });
      expect(unusedRes).toEqual({
        ok: false,
        status: 409,
        error: "الحصة المباشرة انتهت بالفعل",
      });
    });
  });

  describe("generateUniqueSessionCodes & computeCodesSummary", () => {
    it("generates exact count using batch inserts with collision top-up", async () => {
      const existing = new Set<string>();
      let insertCalls = 0;

      const res = await generateUniqueSessionCodes(
        {
          sessionId: "sess-123",
          gradeId: "g1",
          sessionSlug: "REV",
          count: 50,
          maxPasses: 4,
        },
        {
          insertMany: async (rows) => {
            insertCalls += 1;
            let added = 0;
            for (const row of rows) {
              // Simulate a collision on the very first row of pass 1
              if (insertCalls === 1 && added === 0 && existing.size === 0) {
                existing.add(row.code);
                continue;
              }
              if (!existing.has(row.code)) {
                existing.add(row.code);
                added += 1;
              }
            }
            return added;
          },
        },
      );

      expect(res).toEqual({ ok: true, created: 50 });
      expect(insertCalls).toBe(2);
    });

    it("computes code summary in memory", () => {
      expect(
        computeCodesSummary([
          { isRedeemed: true },
          { isRedeemed: false },
          { isRedeemed: true },
        ]),
      ).toEqual({
        totalGenerated: 3,
        redeemedCodes: 2,
        unusedCodes: 1,
        attendanceRate: 67,
      });
    });
  });
});
