import { describe, expect, it } from "vitest";
import {
  decodeHtmlEntities,
  hasMeaningfulRichText,
  parseRichTextToNodes,
  sanitizeQuizRichText,
  stripRichTextToPlainText,
  toEditorHtml,
} from "./quizRichText";

describe("Quiz Rich Text Module", () => {
  describe("sanitizeQuizRichText", () => {
    it("preserves allowed canonical formatting tags and normalizes aliases", () => {
      expect(
        sanitizeQuizRichText(
          "<p>Choose the <b><u>correct</u></b> <i>word</i> and <mark>highlight</mark>.</p>",
        ),
      ).toBe(
        "Choose the <strong><u>correct</u></strong> <em>word</em> and <mark>highlight</mark>.",
      );
    });

    it("strips all attributes and disallowed tags while keeping safe inner text", () => {
      const dirty =
        '<p style="color:red" onclick="alert(1)"><span class="big">The </span><strong style="font-size:99px" onmouseover="evil()">underlined</strong> <a href="javascript:alert(1)">word</a></p>';
      expect(sanitizeQuizRichText(dirty)).toBe(
        "The <strong>underlined</strong> word",
      );
    });

    it("completely removes dangerous script, style, iframe, and svg blocks", () => {
      const attack =
        '<script>alert("xss")</script><style>body{display:none}</style><iframe src="https://evil.com">bad</iframe><svg onload="alert(1)"><circle/></svg><img src=x onerror=alert(1)>Safe <u>text</u>';
      expect(sanitizeQuizRichText(attack)).toBe("Safe <u>text</u>");
    });

    it("converts paragraph breaks and newlines to canonical <br> tags without trailing blanks", () => {
      expect(sanitizeQuizRichText("<p>Line 1</p><p>Line 2</p>")).toBe(
        "Line 1<br>Line 2",
      );
      expect(sanitizeQuizRichText("Line 1\r\nLine 2\n")).toBe(
        "Line 1<br>Line 2",
      );
      expect(
        sanitizeQuizRichText("<p>Line 1</p><p><br></p><p>Line 2</p>"),
      ).toBe("Line 1<br><br>Line 2");
    });

    it("rebalances misnested tags and discards empty mark wrappers", () => {
      expect(sanitizeQuizRichText("<strong><em>Hello</strong></em>")).toBe(
        "<strong><em>Hello</em></strong>",
      );
      expect(sanitizeQuizRichText("<strong>   </strong><br>")).toBe("");
    });

    it("preserves legacy fill-in-the-blank underscores and comparison operators", () => {
      expect(
        sanitizeQuizRichText("He ___ to school when x < 5 and y > 2."),
      ).toBe("He ___ to school when x < 5 and y > 2.");
    });
  });

  describe("stripRichTextToPlainText & hasMeaningfulRichText", () => {
    it("strips formatting tags and decodes entities for Excel and snippets", () => {
      const formatted =
        "The <strong><u>ancient</u></strong> city &amp; &lt;temple&gt;<br>Line 2";
      expect(stripRichTextToPlainText(formatted)).toBe(
        "The ancient city & <temple>\nLine 2",
      );
      expect(stripRichTextToPlainText(formatted, { singleLine: true })).toBe(
        "The ancient city & <temple> Line 2",
      );
    });

    it("detects empty or whitespace-only rich HTML accurately", () => {
      expect(hasMeaningfulRichText("")).toBe(false);
      expect(hasMeaningfulRichText("<strong>   </strong>")).toBe(false);
      expect(hasMeaningfulRichText("<p><br></p>")).toBe(false);
      expect(hasMeaningfulRichText("&nbsp;  ")).toBe(false);
      expect(hasMeaningfulRichText("<u>it</u>")).toBe(true);
    });

    it("decodes &amp; last so double-encoded entities are not over-decoded", () => {
      expect(decodeHtmlEntities("&amp;lt;script&amp;gt;")).toBe("&lt;script&gt;");
    });
  });

  describe("toEditorHtml round-trip safety", () => {
    it("preserves legacy raw angle brackets and splits marks spanning <br>", () => {
      expect(toEditorHtml("Write <noun> where x < 5")).toBe(
        "<p>Write &lt;noun&gt; where x &lt; 5</p>",
      );

      const spanned = "<strong>Line 1<br>Line 2</strong>";
      const editorHtml = toEditorHtml(spanned);
      expect(editorHtml).toBe(
        "<p><strong>Line 1</strong></p><p><strong>Line 2</strong></p>",
      );
      expect(sanitizeQuizRichText(editorHtml)).toBe(
        "<strong>Line 1</strong><br><strong>Line 2</strong>",
      );
    });

    it("round-trips Tiptap-escaped literal <word> without stripping it", () => {
      const fromTiptap = "<p>Replace &lt;verb&gt; with <u>past simple</u>.</p>";
      const stored = sanitizeQuizRichText(fromTiptap);
      expect(stored).toBe("Replace &lt;verb&gt; with <u>past simple</u>.");
      expect(stripRichTextToPlainText(stored)).toBe(
        "Replace <verb> with past simple.",
      );
    });
  });

  describe("parseRichTextToNodes (Pure React AST)", () => {
    it("parses canonical marks and line breaks into structured nodes", () => {
      const nodes = parseRichTextToNodes(
        "What does <strong><u>it</u></strong> refer to?<br>Line 2",
      );
      expect(nodes).toEqual([
        { type: "text", text: "What does " },
        {
          type: "mark",
          tag: "strong",
          children: [
            {
              type: "mark",
              tag: "u",
              children: [{ type: "text", text: "it" }],
            },
          ],
        },
        { type: "text", text: " refer to?" },
        { type: "br" },
        { type: "text", text: "Line 2" },
      ]);
    });

    it("treats any raw non-canonical or attributed tag strictly as literal escaped text", () => {
      const injected =
        '<script>alert(1)</script><strong onclick="x()">bold</strong><img src=x onerror=alert(1)>';
      const nodes = parseRichTextToNodes(injected);
      // None of the injected tags are parsed as marks; orphan closing tags are dropped cleanly
      expect(nodes.every((n) => n.type === "text")).toBe(true);
      expect(nodes).toEqual([
        {
          type: "text",
          text: '<script>alert(1)</script><strong onclick="x()">bold<img src=x onerror=alert(1)>',
        },
      ]);
    });

    it("handles legacy plain text with newlines", () => {
      expect(parseRichTextToNodes("First line\nSecond line")).toEqual([
        { type: "text", text: "First line" },
        { type: "br" },
        { type: "text", text: "Second line" },
      ]);
    });
  });
});
