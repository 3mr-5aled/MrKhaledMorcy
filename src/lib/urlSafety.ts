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

  // Must start with a single forward slash, never "//" or "/\"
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
