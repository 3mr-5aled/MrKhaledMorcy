import type { McpActor } from "@/lib/mcpOAuth";
import { toUTC } from "@/lib/dateUtils";

export const CHARACTER_LIMIT = 25_000;

export type ResponseFormat = "markdown" | "json";

export function adminUrl(actor: McpActor, path: string): string {
  const base = actor.origin.replace(/\/+$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${cleanPath}`;
}

export function generateSlug(name: string, fallbackPrefix: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
  return slug || `${fallbackPrefix}-${Date.now()}`;
}

export function parseEgyptOrIsoDate(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = toUTC(trimmed);
  if (!parsed || Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed;
}

export function mcpText(text: string) {
  return {
    content: [{ type: "text" as const, text }],
  };
}

export function mcpJson<T extends Record<string, unknown>>(
  data: T,
  markdownSummary?: string,
) {
  const text = markdownSummary ?? JSON.stringify(data, null, 2);
  return {
    content: [{ type: "text" as const, text }],
    structuredContent: data,
  };
}

export function mcpError(message: string) {
  return {
    isError: true as const,
    content: [{ type: "text" as const, text: message }],
  };
}

export function formatPaginatedResult<T>(params: {
  items: T[];
  total: number;
  offset: number;
  responseFormat: ResponseFormat;
  renderMarkdown: (slice: T[], meta: { total: number; offset: number; hasMore: boolean; nextOffset?: number }) => string;
}) {
  let slice = params.items;

  const build = (current: T[]) => {
    const nextOffset = params.offset + current.length;
    const hasMore = params.total > nextOffset;
    const page: Record<string, unknown> = {
      total: params.total,
      count: current.length,
      offset: params.offset,
      has_more: hasMore,
      ...(hasMore ? { next_offset: nextOffset } : {}),
      items: current,
    };
    const text =
      params.responseFormat === "json"
        ? JSON.stringify(page, null, 2)
        : params.renderMarkdown(current, {
            total: params.total,
            offset: params.offset,
            hasMore,
            nextOffset: hasMore ? nextOffset : undefined,
          });
    return { page, text };
  };

  let rendered = build(slice);
  while (slice.length > 1 && rendered.text.length > CHARACTER_LIMIT) {
    slice = slice.slice(0, Math.ceil(slice.length / 2));
    rendered = build(slice);
  }

  if (params.responseFormat === "json") {
    return {
      content: [{ type: "text" as const, text: rendered.text }],
      structuredContent: rendered.page,
    };
  }
  return {
    content: [{ type: "text" as const, text: rendered.text }],
  };
}

export function mapPrismaToolError(error: unknown, fallback: string): string {
  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    const code = (error as { code: string }).code;
    if (code === "P2025") return "العنصر المطلوب غير موجود. تحقق من المعرف (ID) عبر أداة العرض المناسبة.";
    if (code === "P2002") return "توجد بيانات مطابقة (slug أو معرف فريد) بالفعل.";
    if (code === "P2003") return "المرجع المرتبط (مرحلة/وحدة/درس) غير موجود. استدعِ platform_get_curriculum_tree أولاً.";
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
