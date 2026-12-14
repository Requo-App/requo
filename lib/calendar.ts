/**
 * Generic UTC/IANA calendar math shared by features.
 *
 * Was duplicated across `features/follow-ups/utils.ts` (full timezone-aware
 * machinery) and `features/invoices/utils.ts` (`addDays`, identical logic).
 * Feature modules import from here; follow-ups re-exports these names from
 * its own utils so existing import paths keep working.
 */

import { getCachedDateTimeFormat } from "@/lib/intl-format";

export function getTodayUtcDateString(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/**
 * Get today's date string in a specific timezone (IANA format).
 * Falls back to UTC if the timezone is invalid.
 */
export function getTodayDateStringInTimezone(timezone: string, now = new Date()) {
  try {
    const formatter = getCachedDateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });

    return formatter.format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

/** Add calendar days to a YYYY-MM-DD date, independent of timezone and DST. */
export function addCalendarDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00.000Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

/**
 * Offset (in ms) between UTC and the given IANA timezone at `instant`.
 *
 * Positive for zones east of Greenwich (`Asia/Tokyo` → +9h), negative west.
 */
function getTimezoneOffsetMs(instant: Date, timezone: string): number {
  const parts = getCachedDateTimeFormat("en-US", {
    timeZone: timezone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);

  const values: Partial<Record<Intl.DateTimeFormatPartTypes, number>> = {};

  for (const part of parts) {
    if (part.type === "literal") {
      continue;
    }

    const numeric = Number(part.value);

    if (!Number.isNaN(numeric)) {
      values[part.type] = numeric;
    }
  }

  // Some ICU builds render midnight as hour 24.
  const hour = values.hour === 24 ? 0 : (values.hour ?? 0);
  const asUtc = Date.UTC(
    values.year ?? 1970,
    (values.month ?? 1) - 1,
    values.day ?? 1,
    hour,
    values.minute ?? 0,
    values.second ?? 0,
  );

  return asUtc - instant.getTime();
}

/** Local wall-clock time of `instant` in `timezone`, read back as a UTC ms value. */
function getWallClockMs(instant: Date, timezone: string): number {
  const offset = getTimezoneOffsetMs(instant, timezone);

  return instant.getTime() + offset;
}

/**
 * Convert a business-local calendar date + wall-clock time into the UTC
 * instant it refers to.
 *
 * The naive "9 AM local = 9:00 − offset" shortcut breaks for every zone east
 * of UTC+9: the local morning falls on the *previous* UTC day, so the stored
 * instant lands on the wrong calendar date. This resolves the wall clock
 * against the zone instead, and handles DST gaps (spring forward) and
 * overlaps (fall back) the way `ZonedDateTime` does.
 */
export function zonedDateTimeToUtc(
  date: string,
  time: string,
  timezone: string,
): Date {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);

  if (
    !year ||
    !month ||
    !day ||
    Number.isNaN(hour) ||
    Number.isNaN(minute)
  ) {
    return new Date(`${date}T12:00:00.000Z`);
  }

  const targetWallMs = Date.UTC(year, month - 1, day, hour, minute, 0);

  let offsets: number[];

  try {
    // Probe around the target so a DST transition inside the probe window
    // still yields the offset that actually applies. The window must span
    // ±24h: for positive-offset zones the target-as-instant is already past
    // a spring-forward transition (e.g. Pacific/Chatham 02:00 gap), so a
    // ±12h window only ever observes the post-transition offset and the
    // gap fallback below can only pick a before-target candidate.
    const probes = [
      targetWallMs,
      targetWallMs - 12 * 60 * 60 * 1000,
      targetWallMs + 12 * 60 * 60 * 1000,
      targetWallMs - 24 * 60 * 60 * 1000,
      targetWallMs + 24 * 60 * 60 * 1000,
    ];

    offsets = [...new Set(probes.map((probe) => getTimezoneOffsetMs(new Date(probe), timezone)))];
  } catch {
    return new Date(`${date}T12:00:00.000Z`);
  }

  for (const offset of offsets) {
    const candidate = new Date(targetWallMs - offset);

    if (getWallClockMs(candidate, timezone) === targetWallMs) {
      return candidate;
    }
  }

  // The wall clock does not exist (DST spring-forward gap). Prefer the first
  // candidate whose wall clock lands after the requested time, so a
  // nonexistent 02:30 resolves to 03:30 in every zone. Picking `offsets[0]`
  // instead would shift forward or backward depending on the zone's UTC
  // offset at the probe instant.
  const candidates = offsets.map((offset) => new Date(targetWallMs - offset));
  let best = candidates[0] ?? new Date(targetWallMs);
  let bestWall = getWallClockMs(best, timezone);

  for (const candidate of candidates.slice(1)) {
    const wall = getWallClockMs(candidate, timezone);
    const bestIsAfter = bestWall > targetWallMs;
    const candidateIsAfter = wall > targetWallMs;

    if (
      (candidateIsAfter && (!bestIsAfter || wall < bestWall)) ||
      (!candidateIsAfter && !bestIsAfter && wall > bestWall)
    ) {
      best = candidate;
      bestWall = wall;
    }
  }

  return best;
}

/**
 * The UTC instant of 00:00 on the given calendar date in the business
 * timezone. Used as the inclusive/exclusive bound for "today" and "tomorrow"
 * in list and overview queries.
 */
export function getBusinessDayStartInstant(
  date: string,
  timezone: string,
): Date {
  return zonedDateTimeToUtc(date, "00:00", timezone);
}

/**
 * Calendar date of an instant, rendered in the given timezone. Without a
 * timezone the UTC date is used, which keeps server and client output
 * identical for records that carry no business context.
 */
export function getDateInputValue(value: Date | string, timezone?: string) {
  if (typeof value === "string") {
    return value.slice(0, 10);
  }

  if (timezone) {
    return getLocalDateString(value, timezone);
  }

  return value.toISOString().slice(0, 10);
}

/**
 * Get today's date string in the given IANA timezone.
 */
export function getLocalDateString(now: Date, timezone: string): string {
  try {
    const formatter = getCachedDateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });

    return formatter.format(now);
  } catch {
    // Fallback to UTC if timezone is invalid
    return getTodayUtcDateString(now);
  }
}
