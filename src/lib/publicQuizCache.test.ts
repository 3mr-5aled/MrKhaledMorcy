import { describe, expect, it, vi } from "vitest";
import {
  invalidateQuizPublicCache,
  PRIVATE_NO_STORE_HEADERS,
  PUBLIC_QUIZ_CACHE_HEADERS,
  QUIZ_CACHE_TAGS,
} from "./publicQuizCache";

describe("Public Quiz Cache Module", () => {
  it("builds stable tags and distinct public vs private cache headers", () => {
    expect(QUIZ_CACHE_TAGS.all).toBe("public-quizzes");
    expect(QUIZ_CACHE_TAGS.byId("quiz_123")).toBe("public-quiz:quiz_123");
    expect(PUBLIC_QUIZ_CACHE_HEADERS["Cache-Control"]).toContain("public");
    expect(PUBLIC_QUIZ_CACHE_HEADERS["Cache-Control"]).toContain("s-maxage=30");
    expect(PRIVATE_NO_STORE_HEADERS["Cache-Control"]).toBe("private, no-store");
  });

  it("invalidates global and per-quiz tags immediately with expire: 0", () => {
    const spy = vi.fn();
    const tags = invalidateQuizPublicCache(["q1", "q2", "q1"], spy);

    expect(tags).toEqual(["public-quizzes", "public-quiz:q1", "public-quiz:q2"]);
    expect(spy).toHaveBeenCalledTimes(3);
    expect(spy).toHaveBeenCalledWith("public-quizzes", { expire: 0 });
    expect(spy).toHaveBeenCalledWith("public-quiz:q1", { expire: 0 });
    expect(spy).toHaveBeenCalledWith("public-quiz:q2", { expire: 0 });
  });

  it("invalidates global list tag when called without quiz IDs", () => {
    const spy = vi.fn();
    const tags = invalidateQuizPublicCache(undefined, spy);
    expect(tags).toEqual(["public-quizzes"]);
    expect(spy).toHaveBeenCalledWith("public-quizzes", { expire: 0 });
  });
});
