import { describe, expect, it } from "vitest";
import { getYearsOfExperience, TEACHER_GRADUATION_YEAR } from "./dateUtils";

describe("dateUtils", () => {
  describe("getYearsOfExperience", () => {
    it("computes years since graduation (1999) in Egypt timezone", () => {
      expect(TEACHER_GRADUATION_YEAR).toBe(1999);
      expect(getYearsOfExperience(new Date("2026-06-01T12:00:00.000Z"))).toBe(
        27,
      );
      expect(getYearsOfExperience(new Date("2027-06-01T12:00:00.000Z"))).toBe(
        28,
      );
    });

    it("uses Africa/Cairo timezone around the New Year boundary", () => {
      // 22:30 UTC on Dec 31 is 00:30 Jan 1 in Cairo (UTC+2)
      expect(getYearsOfExperience(new Date("2026-12-31T22:30:00.000Z"))).toBe(
        28,
      );
    });
  });
});
