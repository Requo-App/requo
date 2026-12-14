/**
 * Cached `Intl` formatter factories.
 *
 * Constructing `Intl.DateTimeFormat` / `Intl.NumberFormat` is expensive
 * (roughly 100–200µs on the server), while formatting with an existing
 * instance is a few microseconds. List rows, chart labels, and email/PDF
 * builders format many values per render, so a formatter must be created once
 * and reused.
 *
 * The cache key is locale + serialized options. Callers only pass a small,
 * bounded set of option shapes (timezones, currencies, a handful of date
 * styles), and the size guard below keeps a caller that passes dynamic values
 * from growing the cache without bound.
 */

const MAX_CACHE_ENTRIES = 1_000;

const dateTimeFormatCache = new Map<string, Intl.DateTimeFormat>();
const numberFormatCache = new Map<string, Intl.NumberFormat>();
const currencyFormatCache = new Map<string, Intl.NumberFormat>();

function buildKey(locale: string | undefined, options: object): string {
  return `${locale ?? "default"}\u0000${JSON.stringify(options)}`;
}

function setBounded<K, V>(cache: Map<K, V>, key: K, value: V): V {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    cache.clear();
  }
  cache.set(key, value);
  return value;
}

export function getCachedDateTimeFormat(
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = buildKey(locale, options);
  return (
    dateTimeFormatCache.get(key) ??
    setBounded(
      dateTimeFormatCache,
      key,
      new Intl.DateTimeFormat(locale, options),
    )
  );
}

export function getCachedNumberFormat(
  locale: string | undefined,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const key = buildKey(locale, options);
  return (
    numberFormatCache.get(key) ??
    setBounded(numberFormatCache, key, new Intl.NumberFormat(locale, options))
  );
}

/**
 * Currency formatter with a cheap key.
 *
 * Money labels are formatted per list row, so the generic cache's
 * `JSON.stringify(options)` key is measurable overhead. This variant keys on
 * the three values that actually vary between currency call sites.
 */
export function getCachedCurrencyFormat(
  locale: string | undefined,
  currency: string,
  {
    minimumFractionDigits = 2,
    maximumFractionDigits = minimumFractionDigits,
  }: {
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
  } = {},
): Intl.NumberFormat {
  const key = `${locale ?? "default"}\u0000${currency}\u0000${minimumFractionDigits}\u0000${maximumFractionDigits}`;
  const cached = currencyFormatCache.get(key);

  if (cached) {
    return cached;
  }

  return setBounded(
    currencyFormatCache,
    key,
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits,
      maximumFractionDigits,
    }),
  );
}

/** Test-only: clear all three caches so assertions cannot leak between cases. */
export function clearIntlFormatterCaches(): void {
  dateTimeFormatCache.clear();
  numberFormatCache.clear();
  currencyFormatCache.clear();
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const ISO_CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Formats a bare `YYYY-MM-DD` calendar date as `Mar 15, 2026`.
 *
 * A calendar date has no instant and no timezone, so it does not need the
 * `Intl` machinery at all. This is the fast path for quote/invoice due dates,
 * which are stored as date-only strings and rendered once per list row.
 *
 * Returns `null` when the value is not a real calendar date (including
 * `2026-02-31`), so callers keep their own invalid-value fallback.
 */
export function formatIsoCalendarDate(value: string): string | null {
  const match = ISO_CALENDAR_DATE.exec(value);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 1 || month < 1 || month > 12 || day < 1) {
    return null;
  }

  const maxDay =
    month === 2 && isLeapYear(year) ? 29 : DAYS_IN_MONTH[month - 1]!;

  if (day > maxDay) {
    return null;
  }

  return `${SHORT_MONTHS[month - 1]} ${day}, ${year}`;
}
