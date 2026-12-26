/**
 * Shared URL validation and safe embed helpers to prevent Open Redirects,
 * Stored XSS (`javascript:` / `data:` URIs), and arbitrary third-party framing.
 */

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "www.youtube-nocookie.com",
  "youtube-nocookie.com",
]);

const YOUTUBE_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

/** Returns true only for absolute `http:` or `https:` URLs without control characters. */
export function isHttpUrl(value: string | null | undefined): boolean {
  if (!value || typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || /[\r\n\t\0]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Returns true for safe relative paths (e.g. `/answers/...`, `/images/...`, `/quizzes/...`)
 * or absolute `http:` / `https:` URLs. Rejects `javascript:`, `data:`, protocol-relative `//`,
 * backslashes, path traversal (`..`), and control characters.
 */
export function isSafeMediaPathOrUrl(
  value: string | null | undefined,
): boolean {
  if (!value || typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || /[\r\n\t\0]/.test(trimmed)) return false;

  if (trimmed.startsWith("/")) {
    if (/^\/[/\\]/.test(trimmed) || trimmed.includes("\\")) {
      return false;
    }
    const segments = trimmed.split("?")[0].split("#")[0].split("/");
    if (segments.some((seg) => seg === "..")) {
      return false;
    }
    return true;
  }

  return isHttpUrl(trimmed);
}

/**
 * Sanitizes a post-login `callbackUrl` so it can only navigate to a same-origin
 * relative path (preventing Open Redirect and `javascript:`/`//host` smuggling).
 */
export function sanitizeCallbackUrl(
  rawUrl: string | null | undefined,
  fallback = "/admin",
): string {
  if (!rawUrl || typeof rawUrl !== "string") {
    return fallback;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed || /[\r\n\t\0]/.test(trimmed)) {
    return fallback;
  }

  if (!/^\/(?![/\\])/.test(trimmed)) {
    return fallback;
  }

  try {
    const sentinelOrigin = "https://sentinel.invalid";
    const parsed = new URL(trimmed, sentinelOrigin);
    if (parsed.origin !== sentinelOrigin) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Returns a trimmed safe `href` (same-origin relative `/` path or `http:`/`https:` URL),
 * or `null` if the URL uses an unsafe scheme (such as `javascript:` or `data:`).
 */
export function toSafeHref(value: string | null | undefined): string | null {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  return isSafeMediaPathOrUrl(trimmed) ? trimmed : null;
}

/** Opens a validated external/media URL in a new tab with `noopener,noreferrer`. */
export function openSafeExternalUrl(value: string | null | undefined): boolean {
  const safeUrl = toSafeHref(value);
  if (!safeUrl || typeof window === "undefined") return false;
  window.open(safeUrl, "_blank", "noopener,noreferrer");
  return true;
}

/** Validates that a URL is an HTTPS Google Forms link (`docs.google.com/forms/...` or `forms.gle/...`). */
export function isSafeGoogleFormUrl(
  value: string | null | undefined,
): boolean {
  if (!value || typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || /[\r\n\t\0]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host === "forms.gle") {
      return parsed.pathname.length > 1;
    }
    if (host === "docs.google.com") {
      return parsed.pathname.startsWith("/forms/");
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Converts a validated Google Forms URL into an embeddable URL while safely
 * preserving any existing query parameters (e.g. `?usp=sf_link`).
 * Returns `null` for non-Google-Forms or unsafe URLs.
 */
export function toSafeGoogleFormEmbedUrl(
  value: string | null | undefined,
): string | null {
  if (!isSafeGoogleFormUrl(value)) return null;
  try {
    const parsed = new URL(value!.trim());
    if (
      parsed.hostname.toLowerCase() === "docs.google.com" &&
      parsed.pathname.includes("/viewform")
    ) {
      parsed.searchParams.set("embedded", "true");
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Extracts a strict 11-character YouTube video ID from a trusted YouTube URL
 * and returns a clean `https://www.youtube.com/embed/<id>` URL, or `null`.
 * Never falls back to returning the raw unvalidated URL.
 */
export function toSafeYouTubeEmbedUrl(
  value: string | null | undefined,
): string | null {
  if (!isHttpUrl(value)) return null;
  try {
    const parsed = new URL(value!.trim());
    const host = parsed.hostname.toLowerCase();
    if (!YOUTUBE_HOSTS.has(host)) return null;

    let candidate: string | null = null;
    if (host === "youtu.be") {
      candidate = parsed.pathname.replace(/^\/+/, "").split("/")[0] || null;
    } else if (parsed.pathname === "/watch") {
      candidate = parsed.searchParams.get("v");
    } else {
      const segments = parsed.pathname.split("/").filter(Boolean);
      if (
        segments.length >= 2 &&
        (segments[0] === "embed" ||
          segments[0] === "shorts" ||
          segments[0] === "live")
      ) {
        candidate = segments[1];
      }
    }

    if (!candidate || !YOUTUBE_VIDEO_ID_RE.test(candidate)) {
      return null;
    }
    return `https://www.youtube.com/embed/${candidate}`;
  } catch {
    return null;
  }
}
