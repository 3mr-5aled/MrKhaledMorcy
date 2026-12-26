import { describe, expect, it } from "vitest";
import { sanitizeCallbackUrl } from "./urlSafety";

describe("sanitizeCallbackUrl", () => {
  it("allows safe relative admin paths with query and hash", () => {
    expect(sanitizeCallbackUrl("/admin")).toBe("/admin");
    expect(sanitizeCallbackUrl("/admin/quizzes?status=DRAFT#top")).toBe(
      "/admin/quizzes?status=DRAFT#top",
    );
    expect(sanitizeCallbackUrl("  /admin/files?page=2  ")).toBe(
      "/admin/files?page=2",
    );
  });

  it("blocks external URLs, protocol-relative URLs, backslashes, and dangerous schemes", () => {
    expect(sanitizeCallbackUrl("https://evil.example/phish")).toBe("/admin");
    expect(sanitizeCallbackUrl("http://evil.example")).toBe("/admin");
    expect(sanitizeCallbackUrl("//evil.example/admin")).toBe("/admin");
    expect(sanitizeCallbackUrl("/\\evil.example")).toBe("/admin");
    expect(sanitizeCallbackUrl("javascript:alert(1)")).toBe("/admin");
    expect(sanitizeCallbackUrl("data:text/html,<script>alert(1)</script>")).toBe(
      "/admin",
    );
    expect(sanitizeCallbackUrl("/admin\r\nSet-Cookie: a=1")).toBe("/admin");
  });

  it("falls back on empty, null, or undefined inputs", () => {
    expect(sanitizeCallbackUrl(null)).toBe("/admin");
    expect(sanitizeCallbackUrl(undefined)).toBe("/admin");
    expect(sanitizeCallbackUrl("")).toBe("/admin");
    expect(sanitizeCallbackUrl("   ", "/custom")).toBe("/custom");
  });
});
