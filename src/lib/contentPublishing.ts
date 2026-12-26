import { toUTC } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import type { CategoryType } from "@prisma/client";

export type PublishStatusValue = "DRAFT" | "SCHEDULED" | "PUBLISHED";
export type PublishActivityAction =
  | "CREATE"
  | "UPDATE"
  | "SCHEDULE"
  | "RESCHEDULE"
  | "PUBLISH";

export interface PublishResolution {
  status: PublishStatusValue;
  publishAt: Date | null;
  activityAction: PublishActivityAction;
}

export interface PlacementInput {
  lessonId?: string | null;
  unitId?: string | null;
  gradeId?: string | null;
}

export interface ResolvedPlacement {
  lessonId: string | null;
  unitId: string | null;
  gradeId: string | null;
}

export interface PlacementLookup {
  findLesson: (
    id: string,
  ) => Promise<{ unitId: string; gradeId: string } | null>;
  findUnit: (id: string) => Promise<{ gradeId: string } | null>;
}

export interface DueContentItem {
  id: string;
  title: string;
  publishAt: Date | null;
}

export interface DueContentStore {
  findDue: (now: Date) => Promise<DueContentItem[]>;
  markPublished: (ids: string[]) => Promise<number>;
}

const defaultPlacementLookup: PlacementLookup = {
  async findLesson(id: string) {
    const lesson = await db.lesson.findUnique({
      where: { id },
      select: { unitId: true, unit: { select: { gradeId: true } } },
    });
    if (!lesson) return null;
    return { unitId: lesson.unitId, gradeId: lesson.unit.gradeId };
  },
  async findUnit(id: string) {
    const unit = await db.unit.findUnique({
      where: { id },
      select: { gradeId: true },
    });
    if (!unit) return null;
    return { gradeId: unit.gradeId };
  },
};

function createDbDueContentStore(target: "answer" | "quiz"): DueContentStore {
  if (target === "answer") {
    return {
      findDue: (now) =>
        db.answer.findMany({
          where: { status: "SCHEDULED", publishAt: { lte: now } },
          select: { id: true, title: true, publishAt: true },
        }),
      markPublished: async (ids) => {
        const result = await db.answer.updateMany({
          where: { id: { in: ids } },
          data: { status: "PUBLISHED" },
        });
        return result.count;
      },
    };
  }
  return {
    findDue: (now) =>
      db.quiz.findMany({
        where: { status: "SCHEDULED", publishAt: { lte: now } },
        select: { id: true, title: true, publishAt: true },
      }),
    markPublished: async (ids) => {
      const result = await db.quiz.updateMany({
        where: { id: { in: ids } },
        data: { status: "PUBLISHED" },
      });
      return result.count;
    },
  };
}

/** Normalizes empty string optional fields on Study Answer payloads to null. */
export function normalizeAnswerBody<T extends Record<string, unknown>>(body: T): T {
  const toNullIfEmpty = (val: unknown) => (val === "" ? null : val);
  return {
    ...body,
    lessonId: toNullIfEmpty(body.lessonId),
    unitId: toNullIfEmpty(body.unitId),
    gradeId: toNullIfEmpty(body.gradeId),
    externalUrl: toNullIfEmpty(body.externalUrl),
    customTitle: toNullIfEmpty(body.customTitle),
    description: toNullIfEmpty(body.description),
  };
}

/** Resolves initial publish status, UTC publishAt, and activity action on create. */
export function resolveCreatePublishState(input: {
  status?: PublishStatusValue;
  publishAt?: Date | string | null;
  now?: Date;
}): PublishResolution {
  const now = input.now ?? new Date();

  if (input.status === "DRAFT") {
    return { status: "DRAFT", publishAt: null, activityAction: "CREATE" };
  }

  const publishAtUTC = input.publishAt ? toUTC(input.publishAt) : null;

  if (publishAtUTC) {
    if (publishAtUTC > now) {
      return {
        status: "SCHEDULED",
        publishAt: publishAtUTC,
        activityAction: "SCHEDULE",
      };
    }
    return {
      status: "PUBLISHED",
      publishAt: publishAtUTC,
      activityAction: "CREATE",
    };
  }

  return {
    status: input.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
    publishAt: null,
    activityAction: "CREATE",
  };
}

/** Resolves publish status transitions, reschedules, and unpublish-to-draft on update. */
export function resolveUpdatePublishState(input: {
  current: { status: PublishStatusValue; publishAt: Date | null };
  next: {
    status?: PublishStatusValue;
    publishAt?: Date | string | null;
  };
  now?: Date;
}): PublishResolution {
  const now = input.now ?? new Date();

  if (input.next.status === "DRAFT") {
    return { status: "DRAFT", publishAt: null, activityAction: "UPDATE" };
  }

  if (input.next.publishAt !== undefined) {
    const nextPublishAtUTC = input.next.publishAt
      ? toUTC(input.next.publishAt)
      : null;

    if (nextPublishAtUTC === null) {
      const requestedStatus =
        input.next.status === "SCHEDULED" ? "DRAFT" : input.next.status;
      const status =
        requestedStatus ??
        (input.current.status === "SCHEDULED"
          ? "DRAFT"
          : input.current.status);
      const activityAction: PublishActivityAction =
        status === "PUBLISHED" && input.current.status !== "PUBLISHED"
          ? "PUBLISH"
          : "UPDATE";
      return { status, publishAt: null, activityAction };
    }

    const publishAtChanged =
      input.current.publishAt?.getTime() !== nextPublishAtUTC.getTime();

    if (nextPublishAtUTC > now) {
      const activityAction: PublishActivityAction = publishAtChanged
        ? input.current.status === "PUBLISHED" ||
          input.current.status === "SCHEDULED"
          ? "RESCHEDULE"
          : "SCHEDULE"
        : "UPDATE";
      return {
        status: "SCHEDULED",
        publishAt: nextPublishAtUTC,
        activityAction,
      };
    }

    const activityAction: PublishActivityAction =
      input.current.status !== "PUBLISHED" ? "PUBLISH" : "UPDATE";
    return {
      status: "PUBLISHED",
      publishAt: nextPublishAtUTC,
      activityAction,
    };
  }

  const rawStatus = input.next.status ?? input.current.status;
  const status =
    rawStatus === "SCHEDULED" && !input.current.publishAt ? "DRAFT" : rawStatus;
  const activityAction: PublishActivityAction =
    status === "PUBLISHED" && input.current.status !== "PUBLISHED"
      ? "PUBLISH"
      : "UPDATE";
  return {
    status,
    publishAt: status === "DRAFT" ? null : input.current.publishAt,
    activityAction,
  };
}

/** Resolves canonical Lesson -> Unit -> Grade placement for create and partial updates. */
export async function resolveCurriculumPlacement(
  input: PlacementInput,
  fallback?: ResolvedPlacement,
  lookup: PlacementLookup = defaultPlacementLookup,
): Promise<ResolvedPlacement> {
  const lessonId =
    input.lessonId !== undefined
      ? input.lessonId || null
      : (fallback?.lessonId ?? null);

  let unitId =
    input.unitId !== undefined
      ? input.unitId || null
      : (fallback?.unitId ?? null);

  let gradeId =
    input.gradeId !== undefined
      ? input.gradeId || null
      : (fallback?.gradeId ?? null);

  if (lessonId && (input.lessonId !== undefined || !fallback)) {
    const lesson = await lookup.findLesson(lessonId);
    if (lesson) {
      unitId = lesson.unitId;
      gradeId = lesson.gradeId;
    }
    return { lessonId, unitId, gradeId };
  }

  if (unitId && (input.unitId !== undefined || input.lessonId === null || !fallback)) {
    const unit = await lookup.findUnit(unitId);
    if (unit) {
      gradeId = unit.gradeId;
    }
  }

  return { lessonId, unitId, gradeId };
}

export const VALID_CATEGORY_TYPES = [
  "LESSON",
  "UNIT_EXERCISE",
  "EXAM",
  "OTHER",
] as const;

export function isValidCategoryType(
  value: string | null | undefined,
): value is CategoryType {
  return (
    typeof value === "string" &&
    (VALID_CATEGORY_TYPES as readonly string[]).includes(value)
  );
}

/** Builds the canonical Prisma where filter for Study Answers and Quizzes. */
export function buildCurriculumFilter(params: {
  lessonId?: string | null;
  unitId?: string | null;
  gradeId?: string | null;
  categoryType?: string | null;
  isAdmin: boolean;
}) {
  const where: Record<string, unknown> = {};

  if (params.categoryType && isValidCategoryType(params.categoryType)) {
    where.categoryType = params.categoryType;
  }

  if (!params.isAdmin) {
    where.isVisible = true;
    where.status = "PUBLISHED";
  }

  if (params.lessonId) {
    where.lessonId = params.lessonId;
  } else if (params.unitId) {
    where.OR = [{ unitId: params.unitId }, { lesson: { unitId: params.unitId } }];
  } else if (params.gradeId) {
    where.OR = [
      { gradeId: params.gradeId },
      { unit: { gradeId: params.gradeId } },
      { lesson: { unit: { gradeId: params.gradeId } } },
    ];
  }

  return where;
}

/** Publishes all scheduled Study Answers or Quizzes whose publishAt has arrived. */
export async function publishDueContent(
  target: "answer" | "quiz",
  options?: { now?: Date; store?: DueContentStore },
): Promise<{
  published: number;
  items: DueContentItem[];
  timestamp: string;
}> {
  const now = options?.now ?? new Date();
  const store = options?.store ?? createDbDueContentStore(target);

  const dueItems = await store.findDue(now);
  if (dueItems.length === 0) {
    return { published: 0, items: [], timestamp: now.toISOString() };
  }

  const published = await store.markPublished(dueItems.map((item) => item.id));
  return {
    published,
    items: dueItems,
    timestamp: now.toISOString(),
  };
}
