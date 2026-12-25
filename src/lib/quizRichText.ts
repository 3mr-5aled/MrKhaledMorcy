/**
 * Deep module owning all Native Quiz rich-text invariants:
 * - Strict allowlist sanitization (strong, em, u, mark, br; zero attributes)
 * - XSS-proof Pure React AST parsing (zero dangerouslySetInnerHTML)
 * - Plain-text stripping (for validation, Excel export, and truncated labels)
 * - Safe round-trip conversion to Tiptap editor HTML (preserving legacy `<` / `>` and `___`)
 */

export type RichTextMarkTag = "strong" | "em" | "u" | "mark";

export type RichTextNode =
  | { type: "text"; text: string }
  | { type: "br" }
  | { type: "mark"; tag: RichTextMarkTag; children: RichTextNode[] };

const DANGEROUS_BLOCK_RE =
  /<(script|style|iframe|object|embed|svg|math|noscript|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const DANGEROUS_OPEN_RE =
  /<(script|style|iframe|object|embed|svg|math|noscript|template)\b[^>]*>/gi;
const HTML_COMMENT_RE = /<!--[\s\S]*?-->/g;
const EMPTY_BLOCK_BR_RE = /<(p|div)\b[^>]*>\s*<br\s*\/?>\s*<\/\1\s*>/gi;
const CLOSING_BLOCK_RE = /<\/(?:p|div|li|h[1-6]|blockquote|tr)\s*>/gi;
const ANY_HTML_TAG_RE = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)(?:\s[^<>]*)?\/?>/g;
const CANONICAL_TAG_RE = /<(\/?)(strong|em|u|mark|br)\s*\/?>/gi;
const EMPTY_MARK_RE = /<(strong|em|u|mark)><\/\1>/g;

const MARK_TAG_ALIASES: Record<string, RichTextMarkTag> = {
  b: "strong",
  strong: "strong",
  i: "em",
  em: "em",
  u: "u",
  ins: "u",
  mark: "mark",
};

/** Closes `target` inside `openStack` while keeping nested marks properly balanced. */
function closeMarkInStack(
  openStack: RichTextMarkTag[],
  target: RichTextMarkTag,
  emit: (chunk: string) => void,
): void {
  const idx = openStack.lastIndexOf(target);
  if (idx === -1) return;

  const reopened: RichTextMarkTag[] = [];
  for (let i = openStack.length - 1; i > idx; i--) {
    const inner = openStack.pop()!;
    emit(`</${inner}>`);
    reopened.push(inner);
  }
  openStack.pop();
  emit(`</${target}>`);

  for (let i = reopened.length - 1; i >= 0; i--) {
    const inner = reopened[i];
    openStack.push(inner);
    emit(`<${inner}>`);
  }
}

/** Decodes common HTML character entities safely (decoding &amp; last). */
export function decodeHtmlEntities(text: string): string {
  if (!text || !text.includes("&")) return text;
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#(?:39|x27);|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

/**
 * Sanitizes rich-text HTML/text to the canonical 5-tag subset
 * (`<strong>`, `<em>`, `<u>`, `<mark>`, `<br>`) with zero attributes.
 * Safe for both Tiptap HTML output and untrusted API/JSON inputs.
 */
export function sanitizeQuizRichText(
  raw: string | null | undefined,
): string {
  if (!raw) return "";

  let working = raw
    .replace(/\r\n?/g, "\n")
    .replace(HTML_COMMENT_RE, "")
    .replace(DANGEROUS_BLOCK_RE, "")
    .replace(DANGEROUS_OPEN_RE, "")
    .replace(EMPTY_BLOCK_BR_RE, "\n")
    .replace(CLOSING_BLOCK_RE, "\n");

  const openStack: RichTextMarkTag[] = [];
  const out: string[] = [];
  let lastIndex = 0;

  const pushText = (chunk: string) => {
    if (!chunk) return;
    const normalized = chunk
      .replace(/\u00a0/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/\n/g, "<br>");
    out.push(normalized);
  };

  ANY_HTML_TAG_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = ANY_HTML_TAG_RE.exec(working)) !== null) {
    if (match.index > lastIndex) {
      pushText(working.slice(lastIndex, match.index));
    }
    lastIndex = ANY_HTML_TAG_RE.lastIndex;

    const isClosing = match[1] === "/";
    const rawTag = match[2].toLowerCase();

    if (rawTag === "br") {
      if (!isClosing) {
        out.push("<br>");
      }
      continue;
    }

    const canonical = MARK_TAG_ALIASES[rawTag];
    if (!canonical) {
      // Disallowed tag: drop the tag wrapper, keep inner text
      continue;
    }

    if (!isClosing) {
      if (!openStack.includes(canonical)) {
        openStack.push(canonical);
        out.push(`<${canonical}>`);
      }
    } else {
      closeMarkInStack(openStack, canonical, (chunk) => out.push(chunk));
    }
  }

  if (lastIndex < working.length) {
    pushText(working.slice(lastIndex));
  }

  while (openStack.length > 0) {
    const tag = openStack.pop()!;
    out.push(`</${tag}>`);
  }

  working = out.join("");

  // Collapse empty mark wrappers iteratively (e.g. <strong><em></em></strong>)
  let prev = "";
  while (prev !== working) {
    prev = working;
    working = working.replace(EMPTY_MARK_RE, "");
  }

  // Trim leading/trailing <br> and whitespace
  working = working
    .replace(/^(?:\s|<br>)+/i, "")
    .replace(/(?:\s|<br>)+$/i, "");

  if (!hasMeaningfulRichText(working)) {
    return "";
  }

  return working;
}

/**
 * Strips all formatting tags and decodes entities to produce clean plain text.
 * Use `{ singleLine: true }` for Excel cells, search snippets, and flagged-question labels.
 */
export function stripRichTextToPlainText(
  input: string | null | undefined,
  options?: { singleLine?: boolean },
): string {
  if (!input) return "";

  const singleLine = options?.singleLine ?? false;

  const withoutDangerous = input
    .replace(/\r\n?/g, "\n")
    .replace(HTML_COMMENT_RE, "")
    .replace(DANGEROUS_BLOCK_RE, "")
    .replace(DANGEROUS_OPEN_RE, "")
    .replace(EMPTY_BLOCK_BR_RE, "\n")
    .replace(CLOSING_BLOCK_RE, "\n")
    .replace(/<br\s*\/?>/gi, "\n");

  // Strip canonical formatting tags (and any stray HTML tags) without touching raw `< 5`
  const withoutTags = withoutDangerous.replace(ANY_HTML_TAG_RE, "");
  const decoded = decodeHtmlEntities(withoutTags).replace(/\u00a0/g, " ");

  if (singleLine) {
    return decoded.replace(/\s+/g, " ").trim();
  }

  return decoded
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Returns true iff the rich-text string contains at least one non-whitespace visible character. */
export function hasMeaningfulRichText(
  input: string | null | undefined,
): boolean {
  return stripRichTextToPlainText(input, { singleLine: true }).length > 0;
}

/**
 * Converts stored canonical rich text (or legacy plain text) into safe Tiptap `<p>` HTML.
 * Escapes any raw `<` / `>` outside the 5 canonical tags so legacy text like `"If x < 5"` or
 * `"Write <noun> here"` is never dropped by ProseMirror's HTML parser.
 */
export function toEditorHtml(stored: string | null | undefined): string {
  if (!stored) return "";

  const normalized = stored.replace(/\r\n?/g, "\n");

  const escapeNonTagText = (segment: string): string =>
    segment.replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const paragraphs: string[] = [];
  let currentLine: string[] = [];
  const openMarks: RichTextMarkTag[] = [];

  const flushLine = () => {
    for (let i = openMarks.length - 1; i >= 0; i--) {
      currentLine.push(`</${openMarks[i]}>`);
    }
    const body = currentLine.join("");
    paragraphs.push(`<p>${body || "<br>"}</p>`);
    currentLine = [];
    for (let i = 0; i < openMarks.length; i++) {
      currentLine.push(`<${openMarks[i]}>`);
    }
  };

  const appendTextWithNewlines = (segment: string) => {
    const parts = segment.split("\n");
    for (let i = 0; i < parts.length; i++) {
      if (parts[i]) {
        currentLine.push(escapeNonTagText(parts[i]));
      }
      if (i < parts.length - 1) {
        flushLine();
      }
    }
  };

  CANONICAL_TAG_RE.lastIndex = 0;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = CANONICAL_TAG_RE.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      appendTextWithNewlines(normalized.slice(lastIndex, match.index));
    }
    lastIndex = CANONICAL_TAG_RE.lastIndex;

    const isClosing = match[1] === "/";
    const tag = match[2].toLowerCase();

    if (tag === "br") {
      if (!isClosing) {
        flushLine();
      }
      continue;
    }

    const mark = tag as RichTextMarkTag;
    if (!isClosing) {
      if (!openMarks.includes(mark)) {
        openMarks.push(mark);
        currentLine.push(`<${mark}>`);
      }
    } else {
      closeMarkInStack(openMarks, mark, (chunk) => currentLine.push(chunk));
    }
  }

  if (lastIndex < normalized.length) {
    appendTextWithNewlines(normalized.slice(lastIndex));
  }

  for (let i = openMarks.length - 1; i >= 0; i--) {
    currentLine.push(`</${openMarks[i]}>`);
  }
  const finalBody = currentLine.join("");
  if (finalBody || paragraphs.length === 0) {
    paragraphs.push(`<p>${finalBody || "<br>"}</p>`);
  }

  return paragraphs.join("");
}

/**
 * Parses stored quiz text into a pure AST of text, line-break, and mark nodes.
 * Only recognizes the 5 canonical tags without attributes; anything else is emitted
 * as a literal text node (making XSS structurally impossible when rendered via React).
 */
export function parseRichTextToNodes(
  input: string | null | undefined,
): RichTextNode[] {
  if (!input) return [];

  const normalized = input.replace(/\r\n?/g, "\n");
  const root: RichTextNode[] = [];
  const stack: Array<{ tag: RichTextMarkTag; children: RichTextNode[] }> = [];

  const currentTarget = () =>
    stack.length > 0 ? stack[stack.length - 1].children : root;

  const pushLiteralText = (rawText: string) => {
    if (!rawText) return;
    const lines = rawText.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = decodeHtmlEntities(lines[i]);
      if (line) {
        const target = currentTarget();
        const prev = target[target.length - 1];
        if (prev && prev.type === "text") {
          prev.text += line;
        } else {
          target.push({ type: "text", text: line });
        }
      }
      if (i < lines.length - 1) {
        currentTarget().push({ type: "br" });
      }
    }
  };

  CANONICAL_TAG_RE.lastIndex = 0;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = CANONICAL_TAG_RE.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      pushLiteralText(normalized.slice(lastIndex, match.index));
    }
    lastIndex = CANONICAL_TAG_RE.lastIndex;

    const isClosing = match[1] === "/";
    const tag = match[2].toLowerCase();

    if (tag === "br") {
      if (!isClosing) {
        currentTarget().push({ type: "br" });
      }
      continue;
    }

    const mark = tag as RichTextMarkTag;
    if (!isClosing) {
      const frame: { tag: RichTextMarkTag; children: RichTextNode[] } = {
        tag: mark,
        children: [],
      };
      currentTarget().push({
        type: "mark",
        tag: mark,
        children: frame.children,
      });
      stack.push(frame);
    } else {
      const idx = stack.map((f) => f.tag).lastIndexOf(mark);
      if (idx !== -1) {
        // Unwind cleanly up to the matching opening tag
        stack.length = idx;
      }
    }
  }

  if (lastIndex < normalized.length) {
    pushLiteralText(normalized.slice(lastIndex));
  }

  return root;
}
