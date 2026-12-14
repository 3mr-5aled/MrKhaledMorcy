import type { QuizOption, QuizSectionDTO, QuestionType } from "@/types/quiz";
import { z } from "zod";

const optionInputSchema = z.union([
  z.string().min(1, "نص الاختيار لا يمكن أن يكون فارغاً"),
  z.object({
    id: z.string().optional(),
    text: z.string().min(1, "نص الاختيار مطلوب"),
    imageUrl: z.string().optional().nullable(),
  }),
]);

const questionInputSchema = z.object({
  type: z.enum(["SINGLE_CHOICE", "MULTIPLE_CHOICE", "SHORT_ANSWER", "ESSAY"], {
    message: "نوع السؤال يجب أن يكون SINGLE_CHOICE أو MULTIPLE_CHOICE أو SHORT_ANSWER أو ESSAY",
  }),
  prompt: z.string().min(1, "نص السؤال مطلوب"),
  points: z.number().min(0, "الدرجة يجب أن تكون 0 أو أكثر").optional().default(1),
  options: z.array(optionInputSchema).optional().default([]),
  correctAnswers: z.array(z.string()).optional().default([]),
  explanation: z.string().optional().nullable(),
  needsImage: z.boolean().optional().default(false),
  imageHint: z.string().optional().nullable(),
  imageUrl: z.string().optional().nullable(),
  isRequired: z.boolean().optional().default(true),
});

const sectionInputSchema = z.object({
  title: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  passageText: z.string().optional().nullable(),
  passageImage: z.string().optional().nullable(),
  needsImage: z.boolean().optional().default(false),
  imageHint: z.string().optional().nullable(),
  questions: z
    .array(questionInputSchema)
    .min(1, "كل قسم يجب أن يحتوي على سؤال واحد على الأقل"),
});

const quizJsonSchema = z
  .object({
    version: z.number().optional(),
    title: z.string().optional(),
    description: z.string().optional().nullable(),
    duration: z.number().int().min(1).optional().nullable(),
    sections: z.array(sectionInputSchema).optional(),
    questions: z.array(questionInputSchema).optional(),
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

  const semanticErrors: string[] = [];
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

      if (
        (q.type === "SINGLE_CHOICE" || q.type === "MULTIPLE_CHOICE") &&
        options.length < 2
      ) {
        semanticErrors.push(
          `القسم ${sIdx + 1} - السؤال ${qIdx + 1}: أسئلة الاختيار تتطلب اختيارين على الأقل.`,
        );
      }

      if (q.type === "SINGLE_CHOICE" && correctAnswers.length !== 1) {
        semanticErrors.push(
          `القسم ${sIdx + 1} - السؤال ${qIdx + 1}: سؤال الاختيار الواحد يجب أن يطابق إجابة صحيحة واحدة.`,
        );
      }

      if (q.type === "MULTIPLE_CHOICE" && correctAnswers.length < 1) {
        semanticErrors.push(
          `القسم ${sIdx + 1} - السؤال ${qIdx + 1}: سؤال الاختيار المتعدد يجب أن يحتوي على إجابة صحيحة واحدة على الأقل.`,
        );
      }

      questionCount += 1;
      totalPoints += q.points;
      if (q.needsImage && !q.imageUrl) {
        needsImageCount += 1;
      }

      return {
        type: q.type,
        prompt: q.prompt.trim(),
        imageUrl: q.imageUrl ?? null,
        needsImage: q.needsImage ?? false,
        imageHint: q.imageHint ?? null,
        points: q.points,
        options,
        correctAnswers,
        explanation: q.explanation ?? null,
        isRequired: q.isRequired ?? true,
        order: qIdx,
      };
    });

    return {
      title: sec.title ?? "",
      description: sec.description ?? "",
      passageText: sec.passageText ?? "",
      passageImage: sec.passageImage ?? null,
      needsImage: sec.needsImage ?? false,
      imageHint: sec.imageHint ?? null,
      order: sIdx,
      questions,
    };
  });

  if (semanticErrors.length > 0) {
    return { success: false, errors: semanticErrors };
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
- Set needsImage: true + Arabic imageHint whenever a question/passage relies on a figure/picture from the book.`;
