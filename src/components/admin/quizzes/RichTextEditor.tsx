"use client";

import { sanitizeQuizRichText, toEditorHtml } from "@/lib/quizRichText";
import Highlight from "@tiptap/extension-highlight";
import StarterKit from "@tiptap/starter-kit";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { Bold, Eraser, Highlighter, Italic, Underline } from "lucide-react";
import { useEffect, useRef } from "react";

interface RichTextEditorProps {
  value: string;
  onChange: (sanitizedHtml: string) => void;
  placeholder?: string;
  minHeightClass?: string;
  compact?: boolean;
  ariaLabel?: string;
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder = "اكتب النص هنا...",
  minHeightClass = "min-h-[76px]",
  compact = false,
  ariaLabel,
}: RichTextEditorProps) {
  const lastEmittedRef = useRef<string>(value);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        blockquote: false,
        bulletList: false,
        code: false,
        codeBlock: false,
        dropcursor: false,
        gapcursor: false,
        heading: false,
        horizontalRule: false,
        link: false,
        listItem: false,
        listKeymap: false,
        orderedList: false,
        strike: false,
        trailingNode: false,
      }),
      Highlight.configure({ multicolor: false }),
    ],
    content: toEditorHtml(value),
    editorProps: {
      attributes: {
        dir: "auto",
        ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
        class: `quiz-rich-editor-content w-full ${minHeightClass} ${
          compact ? "px-3 py-2 text-xs text-gray-700" : "p-3 text-base text-gray-900"
        } outline-none leading-relaxed`,
      },
      transformPastedHTML(html) {
        return toEditorHtml(sanitizeQuizRichText(html));
      },
    },
    onUpdate({ editor: currentEditor }) {
      const sanitized = sanitizeQuizRichText(currentEditor.getHTML());
      lastEmittedRef.current = sanitized;
      onChangeRef.current(sanitized);
    },
  });

  // Sync external updates (e.g., Gemini JSON import, question reorder, initial load)
  useEffect(() => {
    if (!editor) return;
    if (value === lastEmittedRef.current) return;
    lastEmittedRef.current = value;
    const nextHtml = toEditorHtml(value);
    if (editor.getHTML() !== nextHtml) {
      editor.commands.setContent(nextHtml, { emitUpdate: false });
    }
  }, [editor, value]);

  const editorState = useEditorState({
    editor,
    selector: (ctx) => ({
      isBold: ctx.editor?.isActive("bold") ?? false,
      isItalic: ctx.editor?.isActive("italic") ?? false,
      isUnderline: ctx.editor?.isActive("underline") ?? false,
      isHighlight: ctx.editor?.isActive("highlight") ?? false,
      isEmpty: ctx.editor
        ? ctx.editor.state.doc.textContent.length === 0 &&
          ctx.editor.state.doc.childCount <= 1
        : !value,
    }),
  });

  const isEmpty = editorState ? editorState.isEmpty : !value;

  const btnCls = (active: boolean) =>
    `p-1.5 rounded-lg transition-colors flex items-center justify-center ${
      active
        ? "bg-[#1B9AAA] text-white shadow-xs"
        : "text-gray-600 hover:bg-gray-200/70 hover:text-gray-900"
    }`;

  return (
    <div
      className={`quiz-rich-editor rounded-xl border border-gray-200 overflow-hidden transition-all focus-within:ring-2 focus-within:ring-[#1B9AAA] focus-within:border-transparent ${
        compact ? "bg-gray-50 focus-within:bg-white" : "bg-white"
      }`}
    >
      {/* Formatting Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1 px-2 py-1.5 border-b border-gray-100 bg-gray-50/90">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleBold().run()}
            className={btnCls(Boolean(editorState?.isBold))}
            title="خط عريض (Ctrl+B)"
            aria-label="خط عريض"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            className={btnCls(Boolean(editorState?.isItalic))}
            title="خط مائل (Ctrl+I)"
            aria-label="خط مائل"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
            className={btnCls(Boolean(editorState?.isUnderline))}
            title="تسطير (Ctrl+U)"
            aria-label="تسطير"
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleHighlight().run()}
            className={btnCls(Boolean(editorState?.isHighlight))}
            title="تظليل كلمة"
            aria-label="تظليل"
          >
            <Highlighter className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-gray-200 mx-0.5" />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() =>
              editor?.chain().focus().unsetAllMarks().clearNodes().run()
            }
            className={btnCls(false)}
            title="مسح التنسيق"
            aria-label="مسح التنسيق"
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="text-[11px] text-gray-400 hidden sm:inline px-1">
          Ctrl+B / Ctrl+U / Ctrl+I
        </span>
      </div>

      {/* Editor Surface */}
      <div className="relative">
        {isEmpty && (
          <div
            className={`pointer-events-none select-none absolute inset-x-0 top-0 text-gray-400 ${
              compact ? "px-3 py-2 text-xs" : "p-3 text-base"
            }`}
          >
            {placeholder}
          </div>
        )}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
