import { describe, expect, it } from "vitest";
import {
  isHttpUrl,
  isSafeGoogleFormUrl,
  isSafeMediaPathOrUrl,
  sanitizeCallbackUrl,
  toSafeGoogleFormEmbedUrl,
  toSafeHref,
  toSafeYouTubeEmbedUrl,
} from "./urlSafety";

describe("urlSafety", () => {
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
      expect(
        sanitizeCallbackUrl("data:text/html,<script>alert(1)</script>"),
      ).toBe("/admin");
      expect(sanitizeCallbackUrl("/admin\r\nSet-Cookie: a=1")).toBe("/admin");
    });

    it("falls back on empty, null, or undefined inputs", () => {
      expect(sanitizeCallbackUrl(null)).toBe("/admin");
      expect(sanitizeCallbackUrl(undefined)).toBe("/admin");
      expect(sanitizeCallbackUrl("")).toBe("/admin");
      expect(sanitizeCallbackUrl("   ", "/custom")).toBe("/custom");
    });
  });

  describe("isHttpUrl & isSafeMediaPathOrUrl & toSafeHref", () => {
    it("accepts http/https URLs and safe relative media paths while rejecting javascript:/data:/traversal", () => {
      expect(isHttpUrl("https://zoom.us/j/123456")).toBe(true);
      expect(isHttpUrl("http://localhost:3000/test")).toBe(true);
      expect(isHttpUrl("javascript:alert(1)")).toBe(false);
      expect(isHttpUrl("data:text/html,hi")).toBe(false);
      expect(isHttpUrl("/answers/prep-1/file.pdf")).toBe(false);

      expect(isSafeMediaPathOrUrl("/answers/prep-1/u1/file.pdf")).toBe(true);
      expect(
        isSafeMediaPathOrUrl(
          "https://proj.supabase.co/storage/v1/object/public/uploads/a.webp",
        ),
      ).toBe(true);
      expect(isSafeMediaPathOrUrl("javascript:alert(1)")).toBe(false);
      expect(isSafeMediaPathOrUrl("data:image/svg+xml,<svg/>")).toBe(false);
      expect(isSafeMediaPathOrUrl("//evil.example/a.png")).toBe(false);
      expect(isSafeMediaPathOrUrl("/answers/../secret.pdf")).toBe(false);

      expect(toSafeHref("  https://chat.whatsapp.com/abc  ")).toBe(
        "https://chat.whatsapp.com/abc",
      );
      expect(toSafeHref("javascript:alert(document.cookie)")).toBeNull();
    });
  });

  describe("toSafeYouTubeEmbedUrl", () => {
    it("extracts valid 11-char video IDs across standard YouTube URL shapes", () => {
      expect(
        toSafeYouTubeEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5s"),
      ).toBe("https://www.youtube.com/embed/dQw4w9WgXcQ");
      expect(toSafeYouTubeEmbedUrl("https://youtu.be/dQw4w9WgXcQ?si=abc")).toBe(
        "https://www.youtube.com/embed/dQw4w9WgXcQ",
      );
      expect(
        toSafeYouTubeEmbedUrl("https://www.youtube.com/shorts/dQw4w9WgXcQ"),
      ).toBe("https://www.youtube.com/embed/dQw4w9WgXcQ");
      expect(
        toSafeYouTubeEmbedUrl("https://www.youtube.com/embed/dQw4w9WgXcQ"),
      ).toBe("https://www.youtube.com/embed/dQw4w9WgXcQ");
    });

    it("returns null instead of falling back to raw URLs on invalid or malicious inputs", () => {
      expect(toSafeYouTubeEmbedUrl("javascript:alert(1)")).toBeNull();
      expect(toSafeYouTubeEmbedUrl("https://evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
      expect(toSafeYouTubeEmbedUrl("https://www.youtube.com/watch?v=bad")).toBeNull();
      expect(toSafeYouTubeEmbedUrl("")).toBeNull();
    });
  });

  describe("isSafeGoogleFormUrl & toSafeGoogleFormEmbedUrl", () => {
    it("validates Google Forms HTTPS URLs and preserves existing query parameters", () => {
      const withUsp =
        "https://docs.google.com/forms/d/e/1FAIpQLScTest/viewform?usp=sf_link";
      expect(isSafeGoogleFormUrl(withUsp)).toBe(true);
      expect(toSafeGoogleFormEmbedUrl(withUsp)).toBe(
        "https://docs.google.com/forms/d/e/1FAIpQLScTest/viewform?usp=sf_link&embedded=true",
      );

      expect(isSafeGoogleFormUrl("https://forms.gle/abc123")).toBe(true);
      expect(toSafeGoogleFormEmbedUrl("https://forms.gle/abc123")).toBe(
        "https://forms.gle/abc123",
      );
    });

    it("rejects non-HTTPS, non-Google-Forms, and javascript URLs", () => {
      expect(
        isSafeGoogleFormUrl("http://docs.google.com/forms/d/e/123/viewform"),
      ).toBe(false);
      expect(isSafeGoogleFormUrl("https://evil.example/viewform")).toBe(false);
      expect(isSafeGoogleFormUrl("javascript:alert(1)")).toBe(false);
      expect(toSafeGoogleFormEmbedUrl("https://evil.example/viewform")).toBeNull();
    });
  });
});
