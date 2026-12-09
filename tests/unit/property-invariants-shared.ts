import fc from "fast-check";

import { resolveAnalyticsWindow } from "@/features/analytics/lib/window";

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let i = text.startsWith("\uFEFF") ? 1 : 0;
  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };
  for (; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"' && field === "") {
      inQuotes = true;
    } else if (ch === ",") {
      pushField();
    } else if (ch === "\r") {
      if (text[i + 1] === "\n") i += 1;
      pushRow();
    } else if (ch === "\n") {
      pushRow();
    } else {
      field += ch;
    }
  }
  pushRow();
  return rows;
}

export function formatCents(cents: number) {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

export const pad2 = (n: number) => String(n).padStart(2, "0");

export const HISTORY_BY_PLAN = { free: 1, pro: 24, business: null } as const;

export function resolveWindow(
  args: Omit<Parameters<typeof resolveAnalyticsWindow>[0], "planHistoryMonths">,
) {
  return resolveAnalyticsWindow({
    ...args,
    planHistoryMonths: HISTORY_BY_PLAN[args.plan],
  });
}

export const DAY_MS = 86_400_000;

export const validDateArb = fc
  .tuple(
    fc.integer({ min: 2024, max: 2027 }),
    fc.integer({ min: 1, max: 12 }),
    fc.integer({ min: 1, max: 28 }),
  )
  .map(([y, m, d]) => `${y}-${pad2(m)}-${pad2(d)}`);

export const noonArb = validDateArb.map((d) => new Date(`${d}T12:00:00.000Z`));

export function startOfUtcDayMs(date: Date) {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function wallClockInZone(instant: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

export function expectedTokenOverlap(a: string, b: string) {
  const tokens = (s: string) => new Set(s.toLowerCase().split(/\s+/).filter(Boolean));
  const tokensA = tokens(a);
  const tokensB = tokens(b);
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  const [smaller, larger] = tokensA.size <= tokensB.size ? [tokensA, tokensB] : [tokensB, tokensA];
  let intersection = 0;
  for (const token of smaller) {
    if (larger.has(token)) intersection += 1;
  }
  return (intersection / smaller.size) * 100;
}

