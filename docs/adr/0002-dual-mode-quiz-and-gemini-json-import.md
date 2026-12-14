# Dual-Mode Quizzes and External Gemini JSON Import

`Quiz` supports both `NATIVE` (default) and legacy `GOOGLE_FORM` modes, while book-photo-to-quiz extraction is offloaded to an external Gemini Gem JSON workflow (`docs/gemini-quiz-skill.md`) rather than running server-side LLM/OCR calls inside Netlify functions.

## Considered Options

- **Option A (Chosen)**: Dual-mode `Quiz` (`NATIVE | GOOGLE_FORM`) + client-side/teacher-pasted JSON import validated with Zod in the Quiz Builder.
- **Option B**: Replace `GOOGLE_FORM` entirely and migrate/delete old links.
- **Option C**: Upload book photos to a Next.js API route and call Gemini Vision API from Netlify serverless functions.

## Consequences

- Existing `GOOGLE_FORM` quizzes continue working without breaking shared links.
- Zero LLM API cost, zero serverless timeout risk on Netlify, and the teacher can visually review, edit, and upload cropped diagram images (`needsImage`) before publishing.
