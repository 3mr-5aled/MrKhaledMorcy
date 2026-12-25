# Restricted Rich Text Storage Without Raw HTML Rendering

Teacher-authored **Quiz** fields (`Question.prompt`, `QuizSection.passageText`, and `Question.explanation`) use an admin-only **Tiptap v3** editor that saves a strict 5-tag attribute-free HTML subset (`<strong>`, `<em>`, `<u>`, `<mark>`, `<br>`), while all display surfaces render it via a pure React AST parser (`RichTextDisplay`) with zero `dangerouslySetInnerHTML`.

## Considered Options

- **Option A (Chosen)**: Admin-only Tiptap v3 WYSIWYG + server/import allowlist sanitization (`src/lib/quizRichText.ts`) + pure React AST renderer (`RichTextDisplay`), keeping student answer fields plain text.
- **Option B**: Markdown syntax (`**bold**`, `__underline__`) inside plain `<textarea>` inputs.
- **Option C**: Full HTML editor rendered via `dangerouslySetInnerHTML` + `DOMPurify`.

## Consequences

- Egyptian English exam blanks using underscores (`___`) never collide with underline markup, and legacy plain-text questions containing `<` / `>` remain 100% compatible with zero DB migration.
- Student quiz pages download `0 KB` of editor code and have structural immunity to XSS even if untrusted text were injected directly into PostgreSQL.
- Plain-text surfaces (Excel export, validation, flagged-question snippets) share `stripRichTextToPlainText` from the same deep module.
