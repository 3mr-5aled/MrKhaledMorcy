/**
 * Date and timezone utilities for scheduling features
 * All dates are stored in UTC in the database but displayed/managed in Egypt timezone
 */

import { format, formatDistanceToNow, isPast } from "date-fns";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";
import { ar } from "date-fns/locale";

export const EGYPT_TZ = "Africa/Cairo";
export const TEACHER_GRADUATION_YEAR = 1999;

/** Returns years of experience since graduation (1999) in Egypt timezone. */
export function getYearsOfExperience(now: Date = new Date()): number {
  const currentYear = toZonedTime(now, EGYPT_TZ).getFullYear();
  return Math.max(0, currentYear - TEACHER_GRADUATION_YEAR);
}

/**
 * Convert UTC date to Egypt timezone
 */
export function toEgyptTime(date: Date | string | null): Date | null {
  if (!date) return null;
  const dateObj = typeof date === "string" ? new Date(date) : date;
  return toZonedTime(dateObj, EGYPT_TZ);
}

/**
 * Convert Egypt timezone date to UTC for database storage
 */
export function toUTC(date: Date | string | null): Date | null {
  if (!date) return null;
  if (date instanceof Date) {
    return date;
  }
  if (typeof date === "string") {
    // If the string contains a timezone offset or Z, it's already fully qualified (e.g. ISO UTC string)
    if (date.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(date) || /[+-]\d{4}$/.test(date)) {
      return new Date(date);
    }
    // Otherwise, treat it as local Egypt time and convert to UTC
    return fromZonedTime(date, EGYPT_TZ);
  }
  return new Date(date);
}

/**
 * Convert a DatePicker wall-clock Date (whose local Y/M/D/H/m components represent
 * Egypt wall-clock time regardless of the admin's browser timezone) into a UTC Date.
 */
export function egyptWallClockDateToUTC(date: Date | null): Date | null {
  if (!date || Number.isNaN(date.getTime())) return null;
  const wallClock = format(date, "yyyy-MM-dd'T'HH:mm:ss");
  return fromZonedTime(wallClock, EGYPT_TZ);
}

/**
 * Format date in Egypt timezone for display
 */
export function formatEgyptDate(
  date: Date | string | null,
  formatString: string = "dd/MM/yyyy HH:mm",
): string {
  if (!date) return "";
  const dateObj = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(dateObj, EGYPT_TZ, formatString, { locale: ar });
}

/**
 * Format date for datetime-local input (YYYY-MM-DDTHH:mm)
 */
export function formatForDateTimeInput(date: Date | string | null): string {
  if (!date) return "";
  const dateObj = typeof date === "string" ? new Date(date) : date;
  const egyptTime = toEgyptTime(dateObj);
  if (!egyptTime) return "";
  return format(egyptTime, "yyyy-MM-dd'T'HH:mm");
}

/**
 * Check if a date is in the past (in Egypt timezone)
 */
export function isDateInPast(date: Date | string | null): boolean {
  if (!date) return false;
  const dateObj = typeof date === "string" ? new Date(date) : date;
  return isPast(dateObj);
}

/**
 * Get time remaining until date (in Egypt timezone)
 */
export function getTimeRemaining(date: Date | string | null): string {
  if (!date) return "";
  const dateObj = typeof date === "string" ? new Date(date) : date;

  if (isDateInPast(dateObj)) {
    return "منذ " + formatDistanceToNow(dateObj, { locale: ar });
  }

  return "خلال " + formatDistanceToNow(dateObj, { locale: ar });
}

/**
 * Get current date/time in Egypt timezone
 */
export function getNowInEgypt(): Date {
  return toZonedTime(new Date(), EGYPT_TZ);
}
