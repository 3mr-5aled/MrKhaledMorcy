import { describe, expect, it } from "vitest";
import {
  egyptWallClockDateToUTC,
  formatForDateTimeInput,
  getYearsOfExperience,
  TEACHER_GRADUATION_YEAR,
  toEgyptTime,
  toUTC,
} from "./dateUtils";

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

  describe("Egypt wall-clock UTC conversions", () => {
    it("round-trips UTC -> Egypt datetime-local input -> UTC", () => {
      // Winter in Egypt is UTC+2: 14:00 Cairo === 12:00 UTC
      const originalUtc = new Date("2026-12-26T12:00:00.000Z");
      const inputVal = formatForDateTimeInput(originalUtc);
      expect(inputVal).toBe("2026-12-26T14:00");
      expect(toUTC(inputVal)?.toISOString()).toBe("2026-12-26T12:00:00.000Z");

      const zonedDate = toEgyptTime(originalUtc);
      expect(egyptWallClockDateToUTC(zonedDate)?.toISOString()).toBe(
        "2026-12-26T12:00:00.000Z",
      );
    });
  });
});
