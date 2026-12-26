import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  isAdminSession,
  readBoundedJson,
  requireAdminSession,
  withAdminGuard,
  withCronGuard,
  type SessionLike,
} from "./apiResponse";

describe("Route Guard (apiResponse)", () => {
  describe("isAdminSession", () => {
    it("accepts ADMIN and SUPER_ADMIN sessions with a user id", () => {
      expect(isAdminSession({ user: { id: "u1", role: "ADMIN" } })).toBe(true);
      expect(isAdminSession({ user: { id: "u2", role: "SUPER_ADMIN" } })).toBe(
        true,
      );
    });

    it("rejects missing, anonymous, or non-admin sessions", () => {
      expect(isAdminSession(null)).toBe(false);
      expect(isAdminSession(undefined)).toBe(false);
      expect(isAdminSession({ user: null })).toBe(false);
      expect(isAdminSession({ user: { id: "", role: "ADMIN" } })).toBe(false);
      expect(isAdminSession({ user: { id: "u3", role: "STUDENT" } })).toBe(
        false,
      );
      expect(isAdminSession({ user: { id: "u4", role: null } })).toBe(false);
    });
  });

  describe("requireAdminSession", () => {
    it("returns 401 when unauthenticated", async () => {
      const result = await requireAdminSession(async () => null);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.response.status).toBe(401);
      }
    });

    it("returns 403 when authenticated without admin role", async () => {
      const result = await requireAdminSession(async (): Promise<SessionLike> => ({
        user: { id: "u1", role: "USER" },
      }));
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.response.status).toBe(403);
      }
    });

    it("returns validated session for ADMIN", async () => {
      const result = await requireAdminSession(async (): Promise<SessionLike> => ({
        user: { id: "u1", role: "ADMIN", email: "admin@example.com" },
      }));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.session.user.id).toBe("u1");
        expect(result.session.user.role).toBe("ADMIN");
      }
    });
  });

  describe("withAdminGuard", () => {
    it("passes validated session to handler", async () => {
      const guarded = withAdminGuard(
        async (_req, _ctx, session) =>
          Response.json({ userId: session.user.id, role: session.user.role }),
        {
          resolveSession: async () => ({
            user: { id: "admin-1", role: "SUPER_ADMIN" },
          }),
        },
      );

      const res = await guarded(new Request("http://localhost/api/test"), {});
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        userId: "admin-1",
        role: "SUPER_ADMIN",
      });
    });

    it("blocks unauthenticated and non-admin callers before invoking handler", async () => {
      let called = false;
      const unauthGuarded = withAdminGuard(
        async () => {
          called = true;
          return Response.json({ ok: true });
        },
        { resolveSession: async () => null },
      );

      const res401 = await unauthGuarded(
        new Request("http://localhost/api/test"),
        {},
      );
      expect(res401.status).toBe(401);
      expect(called).toBe(false);

      const nonAdminGuarded = withAdminGuard(
        async () => {
          called = true;
          return Response.json({ ok: true });
        },
        { resolveSession: async () => ({ user: { id: "u1", role: "GUEST" } }) },
      );

      const res403 = await nonAdminGuarded(
        new Request("http://localhost/api/test"),
        {},
      );
      expect(res403.status).toBe(403);
      expect(called).toBe(false);
    });

    it("maps ZodError to 400 with Arabic message and unexpected errors to 500", async () => {
      const schema = z.object({ title: z.string().min(1, "العنوان مطلوب") });

      const zodGuarded = withAdminGuard(
        async () => {
          schema.parse({ title: "" });
          return Response.json({ ok: true });
        },
        { resolveSession: async () => ({ user: { id: "a1", role: "ADMIN" } }) },
      );

      const res400 = await zodGuarded(
        new Request("http://localhost/api/test"),
        {},
      );
      expect(res400.status).toBe(400);
      const body400 = await res400.json();
      expect(body400.error).toBe("العنوان مطلوب");
      expect(Array.isArray(body400.details)).toBe(true);

      const errGuarded = withAdminGuard(
        async () => {
          throw new Error("boom");
        },
        {
          errorMessage: "فشل التنفيذ",
          resolveSession: async () => ({ user: { id: "a1", role: "ADMIN" } }),
        },
      );

      const res500 = await errGuarded(
        new Request("http://localhost/api/test"),
        {},
      );
      expect(res500.status).toBe(500);
      expect(await res500.json()).toEqual({ error: "فشل التنفيذ" });

      const prisma404 = withAdminGuard(
        async () => {
          throw Object.assign(new Error("Record not found"), { code: "P2025" });
        },
        { resolveSession: async () => ({ user: { id: "a1", role: "ADMIN" } }) },
      );
      expect((await prisma404(new Request("http://localhost/api/test"), {})).status).toBe(404);

      const prisma409 = withAdminGuard(
        async () => {
          throw Object.assign(new Error("Unique constraint"), { code: "P2002" });
        },
        { resolveSession: async () => ({ user: { id: "a1", role: "ADMIN" } }) },
      );
      expect((await prisma409(new Request("http://localhost/api/test"), {})).status).toBe(409);
    });
  });

  describe("withCronGuard", () => {
    it("returns 500 when CRON_SECRET is unset", async () => {
      const guarded = withCronGuard(async () => Response.json({ ok: true }), {
        getCronSecret: () => undefined,
      });

      const res = await guarded(new Request("http://localhost/api/cron/test"));
      expect(res.status).toBe(500);
    });

    it("returns 401 when Authorization header is missing or invalid", async () => {
      const guarded = withCronGuard(async () => Response.json({ ok: true }), {
        getCronSecret: () => "secret-123",
      });

      const resMissing = await guarded(
        new Request("http://localhost/api/cron/test"),
      );
      expect(resMissing.status).toBe(401);

      const resWrong = await guarded(
        new Request("http://localhost/api/cron/test", {
          headers: { authorization: "Bearer wrong" },
        }),
      );
      expect(resWrong.status).toBe(401);

      const resDifferentLength = await guarded(
        new Request("http://localhost/api/cron/test", {
          headers: { authorization: "Bearer secret-123-extra" },
        }),
      );
      expect(resDifferentLength.status).toBe(401);

      const resWrongScheme = await guarded(
        new Request("http://localhost/api/cron/test", {
          headers: { authorization: "Basic secret-123" },
        }),
      );
      expect(resWrongScheme.status).toBe(401);
    });

    it("invokes handler when Authorization header matches Bearer secret", async () => {
      const guarded = withCronGuard(
        async () => Response.json({ published: 3 }),
        { getCronSecret: () => "secret-123" },
      );

      const res = await guarded(
        new Request("http://localhost/api/cron/test", {
          headers: { authorization: "Bearer secret-123" },
        }),
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ published: 3 });
    });
  });

  describe("readBoundedJson", () => {
    it("parses valid JSON within the byte cap", async () => {
      const req = new Request("http://localhost/api/test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hello: "world" }),
      });
      const res = await readBoundedJson<{ hello: string }>(req, 1024);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.data).toEqual({ hello: "world" });
      }
    });

    it("returns 413 when body exceeds byte cap (with or without Content-Length)", async () => {
      const largeBody = JSON.stringify({ pad: "x".repeat(500) });
      const reqWithHeader = new Request("http://localhost/api/test", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "content-length": String(largeBody.length),
        },
        body: largeBody,
      });
      const res1 = await readBoundedJson(reqWithHeader, 128);
      expect(res1.ok).toBe(false);
      if (!res1.ok) {
        expect(res1.response.status).toBe(413);
      }

      const streamReq = new Request("http://localhost/api/test", {
        method: "POST",
        body: largeBody,
      });
      const res2 = await readBoundedJson(streamReq, 128);
      expect(res2.ok).toBe(false);
      if (!res2.ok) {
        expect(res2.response.status).toBe(413);
      }
    });

    it("returns 400 on malformed JSON", async () => {
      const req = new Request("http://localhost/api/test", {
        method: "POST",
        body: "{bad json",
      });
      const res = await readBoundedJson(req, 1024);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.response.status).toBe(400);
      }
    });
  });
});
