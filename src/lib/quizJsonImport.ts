import {
  QUIZ_LIMITS,
  validateQuizSectionsSemantics,
} from "@/lib/quizAuthoring";
import { sanitizeQuizRichText } from "@/lib/quizRichText";
import type { QuizOption, QuizSectionDTO, QuestionType } from "@/types/quiz";
import { z } from "zod";

const optionInputSchema = z.union([
  z
    .string()
    .min(1, "نص الاختيار لا يمكن أن يكون فارغاً")
    .max(
      QUIZ_LIMITS.maxOptionTextLength,
      `نص الاختيار يجب ألا يتجاوز ${QUIZ_LIMITS.maxOptionTextLength} حرف`,
    ),
  z.object({
    id: z.string().max(64, "معرف الاختيار غير صالح").optional(),
    text: z
      .string()
      .min(1, "نص الاختيار مطلوب")
      .max(
        QUIZ_LIMITS.maxOptionTextLength,
        `نص الاختيار يجب ألا يتجاوز ${QUIZ_LIMITS.maxOptionTextLength} حرف`,
      ),
    imageUrl: z.string().max(1_000, "رابط الصورة طويل جداً").optional().nullable(),
  }),
]);

const questionInputSchema = z.object({
  type: z.enum(["SINGLE_CHOICE", "MULTIPLE_CHOICE", "SHORT_ANSWER", "ESSAY"], {
    message:
      "نوع السؤال يجب أن يكون SINGLE_CHOICE أو MULTIPLE_CHOICE أو SHORT_ANSWER أو ESSAY",
  }),
  prompt: z
    .string()
    .min(1, "نص السؤال مطلوب")
    .max(
      QUIZ_LIMITS.maxPromptLength,
      `نص السؤال يجب ألا يتجاوز ${QUIZ_LIMITS.maxPromptLength} حرف`,
    ),
  points: z
    .number()
    .min(0, "الدرجة يجب أن تكون 0 أو أكثر")
    .max(1000, "درجة السؤال كبيرة جداً")
    .optional()
    .default(1),
  options: z
    .array(optionInputSchema)
    .max(
      QUIZ_LIMITS.maxOptionsPerQuestion,
      `الحد الأقصى للاختيارات هو ${QUIZ_LIMITS.maxOptionsPerQuestion} اختيار`,
    )
    .optional()
    .default([]),
  correctAnswers: z
    .array(
      z
        .string()
        .max(QUIZ_LIMITS.maxCorrectAnswerLength, "الإجابة النموذجية طويلة جداً"),
    )
    .max(
      QUIZ_LIMITS.maxCorrectAnswers,
      `الحد الأقصى للإجابات النموذجية هو ${QUIZ_LIMITS.maxCorrectAnswers}`,
    )
    .optional()
    .default([]),
  explanation: z
    .string()
    .max(
      QUIZ_LIMITS.maxExplanationLength,
      `تفسير الإجابة يجب ألا يتجاوز ${QUIZ_LIMITS.maxExplanationLength} حرف`,
    )
    .optional()
    .nullable(),
  needsImage: z.boolean().optional().default(false),
  imageHint: z.string().max(300, "وصف الصورة طويل جداً").optional().nullable(),
  imageUrl: z.string().max(1_000, "رابط الصورة طويل جداً").optional().nullable(),
  isRequired: z.boolean().optional().default(true),
});

const sectionInputSchema = z.object({
  title: z
    .string()
    .max(QUIZ_LIMITS.maxTitleLength, "عنوان القسم طويل جداً")
    .optional()
    .nullable(),
  description: z
    .string()
    .max(QUIZ_LIMITS.maxDescriptionLength, "وصف القسم طويل جداً")
    .optional()
    .nullable(),
  passageText: z
    .string()
    .max(
      QUIZ_LIMITS.maxPassageLength,
      `نص القطعة يجب ألا يتجاوز ${QUIZ_LIMITS.maxPassageLength} حرف`,
    )
    .optional()
    .nullable(),
  passageImage: z
    .string()
    .max(1_000, "رابط صورة القطعة طويل جداً")
    .optional()
    .nullable(),
  needsImage: z.boolean().optional().default(false),
  imageHint: z.string().max(300, "وصف الصورة طويل جداً").optional().nullable(),
  questions: z
    .array(questionInputSchema)
    .min(1, "كل قسم يجب أن يحتوي على سؤال واحد على الأقل")
    .max(
      QUIZ_LIMITS.maxTotalQuestions,
      `الحد الأقصى لعدد الأسئلة هو ${QUIZ_LIMITS.maxTotalQuestions} سؤال`,
    ),
});

const quizJsonSchema = z
  .object({
    version: z.number().optional(),
    title: z
      .string()
      .max(QUIZ_LIMITS.maxTitleLength, "عنوان الاختبار طويل جداً")
      .optional(),
    description: z
      .string()
      .max(QUIZ_LIMITS.maxDescriptionLength, "وصف الاختبار طويل جداً")
      .optional()
      .nullable(),
    duration: z
      .number()
      .int()
      .min(1, "مدة الاختبار يجب أن تكون دقيقة على الأقل")
      .max(600, "مدة الاختبار لا يمكن أن تتجاوز 600 دقيقة")
      .optional()
      .nullable(),
    sections: z
      .array(sectionInputSchema)
      .max(
        QUIZ_LIMITS.maxSections,
        `الحد الأقصى للأقسام هو ${QUIZ_LIMITS.maxSections} قسم`,
      )
      .optional(),
    questions: z
      .array(questionInputSchema)
      .max(
        QUIZ_LIMITS.maxTotalQuestions,
        `الحد الأقصى لعدد الأسئلة هو ${QUIZ_LIMITS.maxTotalQuestions} سؤال`,
      )
      .optional(),
  })
  .refine(
    (data) =>
      (data.sections && data.sections.length > 0) ||
      (data.questions && data.questions.length > 0),
    {
      message: "يجب أن يحتوي ملف JSON على مصفوفة sections أو questions",
    },
  );

export interface ParsedQuizImport {
  title?: string;
  description?: string | null;
  duration?: number | null;
  sections: QuizSectionDTO[];
  stats: {
    sectionCount: number;
    questionCount: number;
    totalPoints: number;
    needsImageCount: number;
  };
}

const LETTERS = "abcdefghijklmnopqrstuvwxyz";

function normalizeOptions(
  rawOptions: Array<string | { id?: string; text: string; imageUrl?: string | null }>,
): QuizOption[] {
  return rawOptions.map((opt, idx) => {
    const fallbackId = LETTERS[idx] ?? `opt_${idx + 1}`;
    if (typeof opt === "string") {
      return { id: fallbackId, text: opt.trim() };
    }
    return {
      id: (opt.id && opt.id.trim()) || fallbackId,
      text: opt.text.trim(),
      imageUrl: opt.imageUrl ?? null,
    };
  });
}

function resolveCorrectAnswers(
  type: QuestionType,
  rawCorrect: string[],
  options: QuizOption[],
): string[] {
  if (type === "ESSAY" || type === "SHORT_ANSWER") {
    return rawCorrect.map((c) => c.trim()).filter(Boolean);
  }

  const resolved: string[] = [];
  for (const raw of rawCorrect) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    // 1) Exact ID match (case-insensitive)
    const byId = options.find(
      (o) => o.id.toLowerCase() === trimmed.toLowerCase(),
    );
    if (byId) {
      resolved.push(byId.id);
      continue;
    }

    // 2) Exact text match
    const byText = options.find(
      (o) => o.text.toLowerCase() === trimmed.toLowerCase(),
    );
    if (byText) {
      resolved.push(byText.id);
      continue;
    }

    // 3) Numeric 0-based or 1-based fallback
    const num = Number(trimmed);
    if (Number.isInteger(num) && num >= 0 && num < options.length) {
      resolved.push(options[num].id);
    }
  }

  return Array.from(new Set(resolved));
}

/**
 * Strips markdown code fences if present, parses JSON, validates against Schema v1,
 * and returns normalized QuizSectionDTO[] ready for the Quiz Builder.
 */
export function parseQuizJsonImport(
  rawInput: string,
):
  | { success: true; data: ParsedQuizImport }
  | { success: false; errors: string[] } {
  const cleaned = rawInput
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  if (!cleaned) {
    return { success: false, errors: ["الرجاء لصق كود JSON أولاً."] };
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(cleaned);
  } catch (err) {
    return {
      success: false,
      errors: [
        `صيغة JSON غير صالحة: ${err instanceof Error ? err.message : "خطأ غير معروف"}`,
      ],
    };
  }

  const result = quizJsonSchema.safeParse(parsedRaw);
  if (!result.success) {
    const errors = result.error.issues.map((issue) => {
      const pathStr = issue.path.join(" > ");
      return pathStr ? `${pathStr}: ${issue.message}` : issue.message;
    });
    return { success: false, errors };
  }

  const rawSections =
    result.data.sections && result.data.sections.length > 0
      ? result.data.sections
      : [
          {
            title: "",
            description: null,
            passageText: null,
            passageImage: null,
            needsImage: false,
            imageHint: null,
            questions: result.data.questions ?? [],
          },
        ];

  let questionCount = 0;
  let totalPoints = 0;
  let needsImageCount = 0;

  const sections: QuizSectionDTO[] = rawSections.map((sec, sIdx) => {
    if (sec.needsImage && !sec.passageImage) {
      needsImageCount += 1;
    }

    const questions = sec.questions.map((q, qIdx) => {
      const options = normalizeOptions(q.options);
      const correctAnswers = resolveCorrectAnswers(
        q.type,
        q.correctAnswers,
        options,
      );

      questionCount += 1;
      totalPoints += q.points;
      if (q.needsImage && !q.imageUrl) {
        needsImageCount += 1;
      }

      return {
        type: q.type,
        prompt: sanitizeQuizRichText(q.prompt),
        imageUrl: q.imageUrl ?? null,
        needsImage: q.needsImage ?? false,
        imageHint: q.imageHint ?? null,
        points: q.points,
        options,
        correctAnswers,
        explanation: q.explanation
          ? sanitizeQuizRichText(q.explanation) || null
          : null,
        isRequired: q.isRequired ?? true,
        order: qIdx,
      };
    });

    return {
      title: sec.title ?? "",
      description: sec.description ?? "",
      passageText: sec.passageText
        ? sanitizeQuizRichText(sec.passageText)
        : "",
      passageImage: sec.passageImage ?? null,
      needsImage: sec.needsImage ?? false,
      imageHint: sec.imageHint ?? null,
      order: sIdx,
      questions,
    };
  });

  if (questionCount > QUIZ_LIMITS.maxTotalQuestions) {
    return {
      success: false,
      errors: [
        `الحد الأقصى لإجمالي الأسئلة في الاختبار هو ${QUIZ_LIMITS.maxTotalQuestions} سؤال.`,
      ],
    };
  }

  const semantic = validateQuizSectionsSemantics(sections, { strict: true });
  if (!semantic.valid) {
    return { success: false, errors: semantic.errors };
  }

  return {
    success: true,
    data: {
      title: result.data.title,
      description: result.data.description,
      duration: result.data.duration,
      sections,
      stats: {
        sectionCount: sections.length,
        questionCount,
        totalPoints,
        needsImageCount,
      },
    },
  };
}

export const GEMINI_QUIZ_SKILL_PROMPT = `You are an expert Egyptian English-language exam digitizer for Mr. Khaled Morcy's educational platform (Preparatory & Secondary grades).

When the user uploads one or more exam page images (or pastes exam text), extract EVERY question accurately into a single valid JSON object matching Schema v1 below. Output ONLY raw JSON inside a single \`\`\`json code block with NO extra commentary.

### Schema v1
{
  "version": 1,
  "title": "string (Arabic or English quiz title)",
  "description": "string (optional short instructions)",
  "duration": number | null,
  "sections": [
    {
      "title": "string (e.g., 'Choose the correct answer' or 'Reading Comprehension')",
      "description": "string (optional)",
      "passageText": "string | null (full reading passage or dialogue text)",
      "needsImage": boolean,
      "imageHint": "string | null",
      "questions": [
        {
          "type": "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "SHORT_ANSWER" | "ESSAY",
          "prompt": "string",
          "points": number,
          "options": [{ "id": "a", "text": "string" }, { "id": "b", "text": "string" }],
          "correctAnswers": ["a"],
          "explanation": "string (concise Arabic explanation)",
          "needsImage": boolean,
          "imageHint": "string | null",
          "isRequired": true
        }
      ]
    }
  ]
}

Rules:
- Use MULTIPLE_CHOICE (points: 2) for "Choose TWO correct answers" questions.
- Use SHORT_ANSWER with all accepted forms in correctAnswers[] for Fill-in/Rewrite.
- Use ESSAY with options: [] and correctAnswers: [] for Paragraph/Translation/Open questions.
- Rich text formatting in prompt, passageText, and explanation: preserve emphasized words from the exam page using ONLY these attribute-free tags: <strong>bold</strong>, <em>italic</em>, <u>underlined</u>, <mark>highlighted</mark>, and <br> for line breaks (especially underlined words in reading passages and bold/underlined target words in questions). Keep options[] as plain text.
- Set needsImage: true + Arabic imageHint whenever a question/passage relies on a figure/picture from the book.`;
