import { describe, expect, it } from "vitest";
import {
  buildCurriculumFilter,
  publishDueContent,
  resolveCreatePublishState,
  resolveCurriculumPlacement,
  resolveUpdatePublishState,
  type PlacementLookup,
} from "./contentPublishing";

const NOW = new Date("2026-12-15T10:00:00.000Z");
const FUTURE = new Date("2026-12-16T10:00:00.000Z");
const PAST = new Date("2026-12-14T10:00:00.000Z");

describe("Content Publishing & Curriculum Placement", () => {
  describe("resolveCreatePublishState", () => {
    it("defaults to DRAFT without publishAt", () => {
      expect(resolveCreatePublishState({ now: NOW })).toEqual({
        status: "DRAFT",
        publishAt: null,
        activityAction: "CREATE",
      });
    });

    it("clears publishAt when status is explicitly DRAFT", () => {
      expect(
        resolveCreatePublishState({
          status: "DRAFT",
          publishAt: FUTURE.toISOString(),
          now: NOW,
        }),
      ).toEqual({
        status: "DRAFT",
        publishAt: null,
        activityAction: "CREATE",
      });
    });

    it("schedules future publishAt even if status=PUBLISHED is passed, and coerces SCHEDULED without date to DRAFT", () => {
      expect(
        resolveCreatePublishState({
          status: "PUBLISHED",
          publishAt: FUTURE.toISOString(),
          now: NOW,
        }),
      ).toEqual({
        status: "SCHEDULED",
        publishAt: FUTURE,
        activityAction: "SCHEDULE",
      });

      expect(
        resolveCreatePublishState({
          status: "SCHEDULED",
          publishAt: null,
          now: NOW,
        }),
      ).toEqual({
        status: "DRAFT",
        publishAt: null,
        activityAction: "CREATE",
      });
    });

    it("publishes immediately when publishAt is in the past or equal to now", () => {
      expect(
        resolveCreatePublishState({
          publishAt: PAST.toISOString(),
          now: NOW,
        }),
      ).toEqual({
        status: "PUBLISHED",
        publishAt: PAST,
        activityAction: "CREATE",
      });

      expect(
        resolveCreatePublishState({
          publishAt: NOW.toISOString(),
          now: NOW,
        }),
      ).toEqual({
        status: "PUBLISHED",
        publishAt: NOW,
        activityAction: "CREATE",
      });
    });
  });

  describe("resolveUpdatePublishState", () => {
    it("unpublishes a previously scheduled PUBLISHED item to DRAFT without flipping back to SCHEDULED", () => {
      expect(
        resolveUpdatePublishState({
          current: { status: "PUBLISHED", publishAt: PAST },
          next: { status: "DRAFT", publishAt: null },
          now: NOW,
        }),
      ).toEqual({
        status: "DRAFT",
        publishAt: null,
        activityAction: "UPDATE",
      });
    });

    it("reschedules a PUBLISHED item when a new future publishAt is provided", () => {
      expect(
        resolveUpdatePublishState({
          current: { status: "PUBLISHED", publishAt: PAST },
          next: { publishAt: FUTURE.toISOString() },
          now: NOW,
        }),
      ).toEqual({
        status: "SCHEDULED",
        publishAt: FUTURE,
        activityAction: "RESCHEDULE",
      });
    });

    it("reschedules a SCHEDULED item when future publishAt changes", () => {
      const laterFuture = new Date("2026-12-17T10:00:00.000Z");
      expect(
        resolveUpdatePublishState({
          current: { status: "SCHEDULED", publishAt: FUTURE },
          next: { publishAt: laterFuture.toISOString() },
          now: NOW,
        }),
      ).toEqual({
        status: "SCHEDULED",
        publishAt: laterFuture,
        activityAction: "RESCHEDULE",
      });
    });

    it("reverts SCHEDULED to DRAFT when publishAt is cleared without explicit status", () => {
      expect(
        resolveUpdatePublishState({
          current: { status: "SCHEDULED", publishAt: FUTURE },
          next: { publishAt: null },
          now: NOW,
        }),
      ).toEqual({
        status: "DRAFT",
        publishAt: null,
        activityAction: "UPDATE",
      });
    });

    it("schedules a DRAFT when future publishAt is added", () => {
      expect(
        resolveUpdatePublishState({
          current: { status: "DRAFT", publishAt: null },
          next: { publishAt: FUTURE.toISOString() },
          now: NOW,
        }),
      ).toEqual({
        status: "SCHEDULED",
        publishAt: FUTURE,
        activityAction: "SCHEDULE",
      });
    });

    it("publishes a DRAFT immediately when past publishAt or explicit PUBLISHED is given", () => {
      expect(
        resolveUpdatePublishState({
          current: { status: "DRAFT", publishAt: null },
          next: { publishAt: PAST.toISOString() },
          now: NOW,
        }),
      ).toEqual({
        status: "PUBLISHED",
        publishAt: PAST,
        activityAction: "PUBLISH",
      });

      expect(
        resolveUpdatePublishState({
          current: { status: "DRAFT", publishAt: null },
          next: { status: "PUBLISHED" },
          now: NOW,
        }),
      ).toEqual({
        status: "PUBLISHED",
        publishAt: null,
        activityAction: "PUBLISH",
      });

      expect(
        resolveUpdatePublishState({
          current: { status: "DRAFT", publishAt: null },
          next: { status: "SCHEDULED", publishAt: null },
          now: NOW,
        }),
      ).toEqual({
        status: "DRAFT",
        publishAt: null,
        activityAction: "UPDATE",
      });
    });
  });

  describe("resolveCurriculumPlacement", () => {
    const fakeLookup: PlacementLookup = {
      async findLesson(id) {
        if (id === "lesson-1") {
          return { unitId: "unit-1", gradeId: "grade-1" };
        }
        return null;
      },
      async findUnit(id) {
        if (id === "unit-2") {
          return { gradeId: "grade-2" };
        }
        return null;
      },
    };

    it("resolves unitId and gradeId from lessonId", async () => {
      const placed = await resolveCurriculumPlacement(
        { lessonId: "lesson-1" },
        undefined,
        fakeLookup,
      );
      expect(placed).toEqual({
        lessonId: "lesson-1",
        unitId: "unit-1",
        gradeId: "grade-1",
      });
    });

    it("resolves gradeId from unitId when no lessonId is set", async () => {
      const placed = await resolveCurriculumPlacement(
        { unitId: "unit-2" },
        undefined,
        fakeLookup,
      );
      expect(placed).toEqual({
        lessonId: null,
        unitId: "unit-2",
        gradeId: "grade-2",
      });
    });

    it("handles partial update clearing lessonId and switching to unitId", async () => {
      const placed = await resolveCurriculumPlacement(
        { lessonId: null, unitId: "unit-2" },
        { lessonId: "lesson-1", unitId: "unit-1", gradeId: "grade-1" },
        fakeLookup,
      );
      expect(placed).toEqual({
        lessonId: null,
        unitId: "unit-2",
        gradeId: "grade-2",
      });
    });

    it("preserves existing placement on partial update when placement fields are omitted", async () => {
      const placed = await resolveCurriculumPlacement(
        {},
        { lessonId: "lesson-1", unitId: "unit-1", gradeId: "grade-1" },
        fakeLookup,
      );
      expect(placed).toEqual({
        lessonId: "lesson-1",
        unitId: "unit-1",
        gradeId: "grade-1",
      });
    });
  });

  describe("buildCurriculumFilter", () => {
    it("enforces isVisible and status=PUBLISHED for public callers", () => {
      expect(buildCurriculumFilter({ isAdmin: false, unitId: "u1" })).toEqual({
        isVisible: true,
        status: "PUBLISHED",
        OR: [{ unitId: "u1" }, { lesson: { unitId: "u1" } }],
      });
    });

    it("omits visibility constraints for admin callers and supports gradeId OR tree", () => {
      expect(
        buildCurriculumFilter({
          isAdmin: true,
          gradeId: "g1",
          categoryType: "EXAM",
        }),
      ).toEqual({
        categoryType: "EXAM",
        OR: [
          { gradeId: "g1" },
          { unit: { gradeId: "g1" } },
          { lesson: { unit: { gradeId: "g1" } } },
        ],
      });
    });
  });

  describe("publishDueContent", () => {
    it("publishes due items and returns summary using injected clock and store", async () => {
      const marked: string[] = [];
      const result = await publishDueContent("quiz", {
        now: NOW,
        store: {
          findDue: async () => [
            { id: "q1", title: "Quiz 1", publishAt: PAST },
            { id: "q2", title: "Quiz 2", publishAt: NOW },
          ],
          markPublished: async (ids) => {
            marked.push(...ids);
            return ids.length;
          },
        },
      });

      expect(marked).toEqual(["q1", "q2"]);
      expect(result.published).toBe(2);
      expect(result.items).toHaveLength(2);
      expect(result.timestamp).toBe(NOW.toISOString());
    });

    it("skips markPublished when no items are due", async () => {
      let called = false;
      const result = await publishDueContent("answer", {
        now: NOW,
        store: {
          findDue: async () => [],
          markPublished: async () => {
            called = true;
            return 0;
          },
        },
      });

      expect(called).toBe(false);
      expect(result.published).toBe(0);
      expect(result.items).toEqual([]);
    });
  });
});
