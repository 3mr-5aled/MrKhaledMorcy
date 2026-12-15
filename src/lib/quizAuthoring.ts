import type { QuestionType, QuizOption } from "@/types/quiz";
import { z } from "zod";

export const quizOptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1, "نص الاختيار مطلوب"),
  imageUrl: z.string().optional().nullable(),
});

export const quizQuestionSchema = z.object({
  id: z.string().optional(),
  type: z.enum(["SINGLE_CHOICE", "MULTIPLE_CHOICE", "SHORT_ANSWER", "ESSAY"]),
  prompt: z.string().min(1, "نص السؤال مطلوب"),
  imageUrl: z.string().optional().nullable(),
  needsImage: z.boolean().optional().default(false),
  imageHint: z.string().optional().nullable(),
  points: z.number().min(0, "الدرجة يجب أن تكون 0 أو أكثر").default(1),
  options: z.array(quizOptionSchema).optional().default([]),
  correctAnswers: z.array(z.string()).optional().default([]),
  explanation: z.string().optional().nullable(),
  isRequired: z.boolean().optional().default(true),
  order: z.number().int().min(0).optional().default(0),
});

export const quizSectionSchema = z.object({
  id: z.string().optional(),
  title: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  passageText: z.string().optional().nullable(),
  passageImage: z.string().optional().nullable(),
  needsImage: z.boolean().optional().default(false),
  imageHint: z.string().optional().nullable(),
  order: z.number().int().min(0).optional().default(0),
  questions: z.array(quizQuestionSchema).default([]),
});

export function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export const createQuizSchema = z
  .object({
    title: z.string().min(1, "العنوان مطلوب"),
    description: z.string().optional().nullable(),
    mode: z.enum(["NATIVE", "GOOGLE_FORM"]).default("NATIVE"),
    googleFormUrl: z.string().optional().nullable(),
    lessonId: z.string().min(1).optional().nullable(),
    unitId: z.string().optional().nullable(),
    gradeId: z.string().optional().nullable(),
    categoryType: z.enum(["LESSON", "UNIT_EXERCISE", "EXAM", "OTHER"], {
      message: "نوع الفئة غير صالح",
    }),
    customTitle: z.string().optional().nullable(),
    order: z.number().int().min(0).default(0),
    duration: z.number().int().min(1).optional().nullable(),
    resultVisibility: z
      .enum([
        "IMMEDIATE_WITH_ANSWERS",
        "IMMEDIATE_SCORE_ONLY",
        "AFTER_MANUAL_RELEASE",
      ])
      .optional(),
    maxAttempts: z.number().int().min(0).default(1),
    shuffleQuestions: z.boolean().default(false),
    shuffleOptions: z.boolean().default(false),
    publishAt: z.string().datetime().optional().nullable(),
    status: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED"]).optional(),
    isVisible: z.boolean().default(true),
    sections: z.array(quizSectionSchema).optional().default([]),
  })
  .refine((data) => data.lessonId || data.unitId || data.gradeId, {
    message: "يجب تحديد المرحلة أو الوحدة أو الدرس",
    path: ["lessonId"],
  })
  .refine(
    (data) => {
      if (data.mode === "GOOGLE_FORM") {
        if (!data.googleFormUrl) return false;
        return isHttpUrl(data.googleFormUrl);
      }
      return true;
    },
    {
      message: "يجب إدخال رابط Google Form صالح",
      path: ["googleFormUrl"],
    },
  );

export const updateQuizSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  mode: z.enum(["NATIVE", "GOOGLE_FORM"]).optional(),
  googleFormUrl: z.string().optional().nullable(),
  lessonId: z.string().optional().nullable(),
  unitId: z.string().optional().nullable(),
  gradeId: z.string().optional().nullable(),
  categoryType: z
    .enum(["LESSON", "UNIT_EXERCISE", "EXAM", "OTHER"])
    .optional(),
  customTitle: z.string().optional().nullable(),
  order: z.number().int().min(0).optional(),
  duration: z.number().int().min(1).optional().nullable(),
  resultVisibility: z
    .enum([
      "IMMEDIATE_WITH_ANSWERS",
      "IMMEDIATE_SCORE_ONLY",
      "AFTER_MANUAL_RELEASE",
    ])
    .optional(),
  maxAttempts: z.number().int().min(0).optional(),
  shuffleQuestions: z.boolean().optional(),
  shuffleOptions: z.boolean().optional(),
  publishAt: z.string().datetime().optional().nullable(),
  status: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED"]).optional(),
  isVisible: z.boolean().optional(),
  sections: z.array(quizSectionSchema).optional(),
});

export type QuizSectionPayload = z.infer<typeof quizSectionSchema>;
export type QuizQuestionPayload = z.infer<typeof quizQuestionSchema>;

/** Computes total points across all Quiz Sections and Questions. */
export function calculateQuizTotalPoints(
  sections: Array<{ questions: Array<{ points?: number }> }>,
): number {
  return sections.reduce(
    (sum, sec) =>
      sum + sec.questions.reduce((qSum, q) => qSum + (q.points || 0), 0),
    0,
  );
}

/** Returns the default Result Visibility for a Quiz categoryType. */
export function getDefaultResultVisibility(
  categoryType: string,
): "IMMEDIATE_SCORE_ONLY" | "IMMEDIATE_WITH_ANSWERS" {
  return categoryType === "EXAM"
    ? "IMMEDIATE_SCORE_ONLY"
    : "IMMEDIATE_WITH_ANSWERS";
}

/**
 * Validates Quiz Section and Question semantics.
 * - `strict: false` (DRAFT): requires non-empty prompt and <= 1 answer on SINGLE_CHOICE,
 *   while allowing incomplete choice options/keys while drafting.
 * - `strict: true` (PUBLISHED / SCHEDULED / Gemini import): requires >= 2 valid options and
 *   exact answer-key completeness matching valid option IDs.
 */
export function validateQuizSectionsSemantics(
  sections: Array<{
    questions: Array<{
      type: QuestionType;
      prompt: string;
      options: QuizOption[];
      correctAnswers: string[];
    }>;
  }>,
  options: { strict: boolean },
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  for (let sIdx = 0; sIdx < sections.length; sIdx++) {
    const sec = sections[sIdx];
    for (let qIdx = 0; qIdx < sec.questions.length; qIdx++) {
      const q = sec.questions[qIdx];
      const label = `القسم ${sIdx + 1} - السؤال ${qIdx + 1}`;

      if (!q.prompt || q.prompt.trim().length === 0) {
        errors.push(`${label}: نص السؤال مطلوب`);
        continue;
      }

      if (q.type === "SINGLE_CHOICE" || q.type === "MULTIPLE_CHOICE") {
        const validOpts = q.options.filter(
          (o) => o.text && o.text.trim().length > 0,
        );
        const validOptionIds = new Set(validOpts.map((o) => o.id));
        const validCorrectAnswers = q.correctAnswers.filter((id) =>
          validOptionIds.has(id),
        );

        if (q.type === "SINGLE_CHOICE" && q.correctAnswers.length > 1) {
          errors.push(
            `${label}: سؤال الاختيار الواحد يجب أن يطابق إجابة صحيحة واحدة.`,
          );
          continue;
        }

        if (options.strict) {
          if (validOpts.length < 2) {
            errors.push(`${label}: أسئلة الاختيار تتطلب اختيارين على الأقل.`);
            continue;
          }
          if (q.type === "SINGLE_CHOICE" && validCorrectAnswers.length !== 1) {
            errors.push(
              `${label}: سؤال الاختيار الواحد يجب أن يطابق إجابة صحيحة واحدة.`,
            );
          } else if (
            q.type === "MULTIPLE_CHOICE" &&
            (validCorrectAnswers.length < 1 ||
              validCorrectAnswers.length !== q.correctAnswers.length)
          ) {
            errors.push(
              `${label}: سؤال الاختيار المتعدد يجب أن يحتوي على إجابة صحيحة واحدة على الأقل.`,
            );
          }
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/** Validates an existing Quiz's persisted Questions before status-only publish/schedule. */
export function validateExistingQuizForPublish(
  questions: Array<{
    type: string;
    prompt: string;
    options: unknown;
    correctAnswers: string[];
  }>,
): { valid: boolean; errors: string[] } {
  if (questions.length === 0) {
    return {
      valid: false,
      errors: ["يجب إضافة سؤال واحد على الأقل قبل النشر"],
    };
  }
  return validateQuizSectionsSemantics(
    [
      {
        questions: questions.map((q) => ({
          type: q.type as QuestionType,
          prompt: q.prompt,
          options: Array.isArray(q.options) ? (q.options as QuizOption[]) : [],
          correctAnswers: q.correctAnswers ?? [],
        })),
      },
    ],
    { strict: true },
  );
}

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort();
  const sortedB = [...b].sort();
  return sortedA.every((val, idx) => val === sortedB[idx]);
}

/** Plans deletions, totalPoints, and needsRegrade for a Quiz graph update. */
export function planQuizGraphSync(
  oldQuestions: Array<{
    id: string;
    type: string;
    points: number;
    correctAnswers: string[];
  }>,
  existingSectionIds: string[],
  sectionsPayload: QuizSectionPayload[],
  existingAttemptCount: number,
): {
  sectionsToDelete: string[];
  questionsToDelete: string[];
  needsRegrade: boolean;
  totalPoints: number;
} {
  const incomingSectionIds = new Set(
    sectionsPayload.map((s) => s.id).filter(Boolean) as string[],
  );
  const sectionsToDelete = existingSectionIds.filter(
    (secId) => !incomingSectionIds.has(secId),
  );

  const incomingQuestionIds = new Set(
    sectionsPayload
      .flatMap((s) => s.questions.map((q) => q.id))
      .filter(Boolean) as string[],
  );
  const questionsToDelete = oldQuestions
    .map((q) => q.id)
    .filter((qId) => !incomingQuestionIds.has(qId));

  const oldQuestionMap = new Map(oldQuestions.map((q) => [q.id, q]));
  let needsRegrade = false;

  if (existingAttemptCount > 0) {
    for (const sec of sectionsPayload) {
      for (const q of sec.questions) {
        const prevQ = q.id ? oldQuestionMap.get(q.id) : undefined;
        if (
          prevQ &&
          (prevQ.points !== q.points ||
            prevQ.type !== q.type ||
            !arraysEqual(prevQ.correctAnswers, q.correctAnswers))
        ) {
          needsRegrade = true;
          break;
        }
      }
      if (needsRegrade) break;
    }
  }

  return {
    sectionsToDelete,
    questionsToDelete,
    needsRegrade,
    totalPoints: calculateQuizTotalPoints(sectionsPayload),
  };
}

export interface QuizGraphTx {
  quizSection: {
    findMany: (args: {
      where: { quizId: string };
      select: { id: true };
    }) => Promise<Array<{ id: string }>>;
    deleteMany: (args: {
      where: { id: { in: string[] }; quizId: string };
    }) => Promise<unknown>;
    update: (args: {
      where: { id: string };
      data: Record<string, unknown>;
    }) => Promise<unknown>;
    create: (args: { data: Record<string, unknown> }) => Promise<{ id: string }>;
  };
  quizQuestion: {
    deleteMany: (args: {
      where: { id: { in: string[] }; quizId: string };
    }) => Promise<unknown>;
    update: (args: {
      where: { id: string };
      data: Record<string, unknown>;
    }) => Promise<unknown>;
    create: (args: { data: Record<string, unknown> }) => Promise<unknown>;
  };
}

function buildSectionData(sec: QuizSectionPayload, order: number) {
  return {
    title: sec.title || null,
    description: sec.description || null,
    passageText: sec.passageText || null,
    passageImage: sec.passageImage || null,
    needsImage: sec.needsImage,
    imageHint: sec.imageHint || null,
    order,
  };
}

function buildQuestionData(
  q: QuizQuestionPayload,
  sectionId: string,
  order: number,
) {
  return {
    sectionId,
    type: q.type,
    prompt: q.prompt,
    imageUrl: q.imageUrl || null,
    needsImage: q.needsImage,
    imageHint: q.imageHint || null,
    points: q.points,
    options: q.options,
    correctAnswers: q.correctAnswers,
    explanation: q.explanation || null,
    isRequired: q.isRequired,
    order,
  };
}

/** Synchronizes Quiz Sections and Questions inside an active transaction. */
export async function syncQuizSectionsGraph(
  tx: QuizGraphTx,
  quizId: string,
  oldQuiz: {
    questions: Array<{
      id: string;
      type: string;
      points: number;
      correctAnswers: string[];
    }>;
    _count: { attempts: number };
  },
  sectionsPayload: QuizSectionPayload[],
): Promise<{ needsRegrade: boolean; totalPoints: number }> {
  const existingSections = await tx.quizSection.findMany({
    where: { quizId },
    select: { id: true },
  });
  const existingSectionIds = existingSections.map((s) => s.id);
  const oldQuestionIds = new Set(oldQuiz.questions.map((q) => q.id));

  const plan = planQuizGraphSync(
    oldQuiz.questions,
    existingSectionIds,
    sectionsPayload,
    oldQuiz._count.attempts,
  );

  if (plan.questionsToDelete.length > 0) {
    await tx.quizQuestion.deleteMany({
      where: { id: { in: plan.questionsToDelete }, quizId },
    });
  }

  if (plan.sectionsToDelete.length > 0) {
    await tx.quizSection.deleteMany({
      where: { id: { in: plan.sectionsToDelete }, quizId },
    });
  }

  const existingSectionSet = new Set(existingSectionIds);

  for (let sIdx = 0; sIdx < sectionsPayload.length; sIdx++) {
    const sec = sectionsPayload[sIdx];
    const sectionData = buildSectionData(sec, sIdx);
    let targetSectionId = sec.id;

    if (targetSectionId && existingSectionSet.has(targetSectionId)) {
      await tx.quizSection.update({
        where: { id: targetSectionId },
        data: sectionData,
      });
    } else {
      const created = await tx.quizSection.create({
        data: { quizId, ...sectionData },
      });
      targetSectionId = created.id;
    }

    for (let qIdx = 0; qIdx < sec.questions.length; qIdx++) {
      const q = sec.questions[qIdx];
      const questionData = buildQuestionData(q, targetSectionId, qIdx);
      if (q.id && oldQuestionIds.has(q.id)) {
        await tx.quizQuestion.update({
          where: { id: q.id },
          data: questionData,
        });
      } else {
        await tx.quizQuestion.create({
          data: { quizId, ...questionData },
        });
      }
    }
  }

  return { needsRegrade: plan.needsRegrade, totalPoints: plan.totalPoints };
}
