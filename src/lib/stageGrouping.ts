import type { Grade } from "@/types/entities";

export const CANONICAL_STAGES = [
  "المرحلة الإعدادية",
  "المرحلة الثانوية",
  "المرحلة الجامعية",
] as const;

export type StageMeta = {
  stage: string;
  shortLabel: string;
  badgeClass: string;
  headerClass: string;
  dotColor: string;
};

export function getStageMeta(stage: string): StageMeta {
  switch (stage) {
    case "المرحلة الإعدادية":
      return {
        stage,
        shortLabel: "الإعدادي",
        badgeClass: "bg-[#1B9AAA]/12 text-[#1B9AAA] border-[#1B9AAA]/25",
        headerClass:
          "bg-[#1B9AAA]/12 hover:bg-[#1B9AAA]/18 text-[#0f6b78] border-[#1B9AAA]/20",
        dotColor: "#1B9AAA",
      };
    case "المرحلة الثانوية":
      return {
        stage,
        shortLabel: "الثانوي",
        badgeClass: "bg-[#06D6A0]/15 text-emerald-700 border-[#06D6A0]/30",
        headerClass:
          "bg-[#06D6A0]/15 hover:bg-[#06D6A0]/22 text-emerald-900 border-[#06D6A0]/25",
        dotColor: "#06D6A0",
      };
    case "المرحلة الجامعية":
      return {
        stage,
        shortLabel: "الجامعي",
        badgeClass: "bg-[#FFC43D]/25 text-amber-900 border-[#FFC43D]/45",
        headerClass:
          "bg-[#FFC43D]/22 hover:bg-[#FFC43D]/30 text-amber-950 border-[#FFC43D]/35",
        dotColor: "#FFC43D",
      };
    default:
      return {
        stage: stage || "مراحل أخرى",
        shortLabel: stage || "أخرى",
        badgeClass: "bg-gray-100 text-gray-700 border-gray-200",
        headerClass:
          "bg-gray-200/70 hover:bg-gray-200 text-gray-900 border-gray-200",
        dotColor: "#6B7280",
      };
  }
}

export interface StageGroup<T> {
  stage: string;
  meta: StageMeta;
  items: T[];
}

/**
 * Groups items by educational stage in canonical order:
 * المرحلة الإعدادية -> المرحلة الثانوية -> المرحلة الجامعية -> any custom stages.
 */
export function groupByStage<T>(
  items: T[],
  getStage: (item: T) => string | undefined | null,
): StageGroup<T>[] {
  const buckets = new Map<string, T[]>();

  for (const item of items) {
    const raw = getStage(item)?.trim() || "مراحل أخرى";
    const list = buckets.get(raw);
    if (list) {
      list.push(item);
    } else {
      buckets.set(raw, [item]);
    }
  }

  const orderedKeys: string[] = [];
  for (const canonical of CANONICAL_STAGES) {
    if (buckets.has(canonical)) {
      orderedKeys.push(canonical);
    }
  }
  for (const key of buckets.keys()) {
    if (!orderedKeys.includes(key)) {
      orderedKeys.push(key);
    }
  }

  return orderedKeys.map((stage) => ({
    stage,
    meta: getStageMeta(stage),
    items: buckets.get(stage) ?? [],
  }));
}

export function groupGradesByStage(grades: Grade[]): StageGroup<Grade>[] {
  const sorted = [...grades].sort((a, b) => a.order - b.order);
  return groupByStage(sorted, (g) => g.stage);
}
