import { buildCurriculumFilter } from "@/lib/contentPublishing";
import { db } from "@/lib/db";
import { sanitizeQuizForCaller } from "@/lib/quizEvaluation";
import type { Prisma } from "@prisma/client";
import { revalidateTag, unstable_cache } from "next/cache";

export const QUIZ_CACHE_TAGS = {
  all: "public-quizzes",
  byId: (id: string) => `public-quiz:${id}`,
} as const;

export const PUBLIC_QUIZ_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
} as const;

export const PRIVATE_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
} as const;

export interface PublicQuizListFilters {
  gradeId?: string | null;
  unitId?: string | null;
  lessonId?: string | null;
  categoryType?: string | null;
}

/**
 * Fetches a single published, visible Quiz sanitized for public callers (no answer keys)
 * behind Next.js Data Cache (`unstable_cache`) to absorb exam-launch traffic spikes.
 */
export async function getCachedPublicQuizById(id: string) {
  const cachedFetch = unstable_cache(
    async () => {
      const quiz = await db.quiz.findUnique({
        where: { id },
        include: {
          lesson: {
            include: {
              unit: {
                include: {
                  grade: true,
                },
              },
            },
          },
          unit: {
            include: {
              grade: true,
            },
          },
          grade: true,
          sections: {
            orderBy: { order: "asc" },
            include: {
              questions: {
                orderBy: { order: "asc" },
              },
            },
          },
          _count: {
            select: {
              questions: true,
              attempts: true,
            },
          },
        },
      });

      if (!quiz || !quiz.isVisible || quiz.status !== "PUBLISHED") {
        return null;
      }

      return sanitizeQuizForCaller(quiz, false);
    },
    ["public-quiz-by-id", id],
    {
      revalidate: 60,
      tags: [QUIZ_CACHE_TAGS.all, QUIZ_CACHE_TAGS.byId(id)],
    },
  );

  return cachedFetch();
}

/**
 * Fetches the public list of published, visible Quizzes for a curriculum filter
 * behind Next.js Data Cache (`unstable_cache`).
 */
export async function getCachedPublicQuizList(filters: PublicQuizListFilters) {
  const cacheKeyParts = [
    "public-quiz-list",
    filters.gradeId || "",
    filters.unitId || "",
    filters.lessonId || "",
    filters.categoryType || "",
  ];

  const cachedFetch = unstable_cache(
    async () => {
      const where = buildCurriculumFilter({
        lessonId: filters.lessonId ?? null,
        unitId: filters.unitId ?? null,
        gradeId: filters.gradeId ?? null,
        categoryType: filters.categoryType ?? null,
        isAdmin: false,
      }) as Prisma.QuizWhereInput;

      return db.quiz.findMany({
        where,
        orderBy: { order: "asc" },
        include: {
          lesson: {
            include: {
              unit: {
                include: {
                  grade: true,
                },
              },
            },
          },
          unit: {
            include: {
              grade: true,
            },
          },
          grade: true,
          _count: {
            select: {
              questions: true,
              attempts: true,
            },
          },
        },
      });
    },
    cacheKeyParts,
    {
      revalidate: 60,
      tags: [QUIZ_CACHE_TAGS.all],
    },
  );

  return cachedFetch();
}

/**
 * Immediately expires cached public quiz entries after admin mutations or scheduled publishes.
 * Accepts an optional `revalidateFn` seam for deterministic unit testing.
 */
export function invalidateQuizPublicCache(
  quizIds?: string | string[],
  revalidateFn: (tag: string, profile: { expire: number }) => void = (
    tag,
    profile,
  ) => {
    try {
      revalidateTag(tag, profile);
    } catch {
      // Safe no-op when executed outside a Next.js request context (e.g. unit tests)
    }
  },
): string[] {
  const tags = new Set<string>([QUIZ_CACHE_TAGS.all]);
  const ids = Array.isArray(quizIds) ? quizIds : quizIds ? [quizIds] : [];
  for (const id of ids) {
    if (id) tags.add(QUIZ_CACHE_TAGS.byId(id));
  }

  const invalidated = Array.from(tags);
  for (const tag of invalidated) {
    revalidateFn(tag, { expire: 0 });
  }
  return invalidated;
}
