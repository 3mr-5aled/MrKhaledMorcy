import { parseRichTextToNodes, type RichTextNode } from "@/lib/quizRichText";
import React, { useMemo } from "react";

interface RichTextDisplayProps {
  content: string | null | undefined;
  as?: "span" | "div";
  className?: string;
  dir?: "auto" | "rtl" | "ltr";
}

function renderNodes(nodes: RichTextNode[], keyPrefix: string): React.ReactNode {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (node.type === "text") {
      return <React.Fragment key={key}>{node.text}</React.Fragment>;
    }
    if (node.type === "br") {
      return <br key={key} />;
    }

    const children = renderNodes(node.children, key);
    switch (node.tag) {
      case "strong":
        return (
          <strong key={key} className="font-extrabold">
            {children}
          </strong>
        );
      case "em":
        return (
          <em key={key} className="italic">
            {children}
          </em>
        );
      case "u":
        return (
          <u
            key={key}
            className="underline decoration-2 underline-offset-4 decoration-[#1B9AAA]"
          >
            {children}
          </u>
        );
      case "mark":
        return (
          <mark
            key={key}
            className="bg-[#FFC43D]/45 text-inherit px-1 rounded"
          >
            {children}
          </mark>
        );
    }
  });
}

/**
 * Pure React AST renderer for sanitized quiz rich text.
 * Uses zero dangerouslySetInnerHTML so XSS is structurally impossible.
 */
export default function RichTextDisplay({
  content,
  as = "span",
  className,
  dir = "auto",
}: RichTextDisplayProps) {
  const nodes = useMemo(() => parseRichTextToNodes(content), [content]);

  if (nodes.length === 0) return null;

  const rendered = renderNodes(nodes, "rt");
  if (as === "div") {
    return (
      <div dir={dir} className={className}>
        {rendered}
      </div>
    );
  }

  return (
    <span dir={dir} className={className}>
      {rendered}
    </span>
  );
}
