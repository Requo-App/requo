type FieldSpec = { min: number; max: number };

const FIELD_SPECS: FieldSpec[] = [
  { min: 0, max: 59 },
  { min: 0, max: 23 },
  { min: 1, max: 31 },
  { min: 1, max: 12 },
  { min: 0, max: 7 },
];

function parseField(field: string, spec: FieldSpec, dow = false): Set<number> {
  const values = new Set<number>();
  for (const part of field.split(",")) {
    const [range, stepRaw] = part.split("/");
    const step = stepRaw === undefined ? 1 : Number(stepRaw);
    if (!Number.isInteger(step) || step < 1) {
      throw new Error(`Invalid cron step: ${part}`);
    }
    let start: number;
    let end: number;
    if (range === "*") {
      start = spec.min;
      end = spec.max;
    } else if (range.includes("-")) {
      const [a, b] = range.split("-");
      start = Number(a);
      end = Number(b);
    } else {
      start = Number(range);
      end = stepRaw === undefined ? start : spec.max;
    }
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < spec.min ||
      end > spec.max ||
      start > end
    ) {
      throw new Error(`Invalid cron field: ${field}`);
    }
    for (let value = start; value <= end; value += step) {
      values.add(dow && value === 7 ? 0 : value);
    }
  }
  return values;
}

export type ParsedCron = {
  minutes: Set<number>;
  hours: Set<number>;
  daysOfMonth: Set<number>;
  months: Set<number>;
  daysOfWeek: Set<number>;
  domWildcard: boolean;
  dowWildcard: boolean;
};

export function parseCron(expression: string): ParsedCron {
  const fields = expression.trim().split(/\s+/);
  if (fields.length !== 5) {
    throw new Error(`Cron expression must have 5 fields: ${expression}`);
  }
  return {
    minutes: parseField(fields[0], FIELD_SPECS[0]),
    hours: parseField(fields[1], FIELD_SPECS[1]),
    daysOfMonth: parseField(fields[2], FIELD_SPECS[2]),
    months: parseField(fields[3], FIELD_SPECS[3]),
    daysOfWeek: parseField(fields[4], FIELD_SPECS[4], true),
    domWildcard: fields[2] === "*",
    dowWildcard: fields[4] === "*",
  };
}

function dayMatches(cron: ParsedCron, date: Date): boolean {
  const dom = cron.daysOfMonth.has(date.getUTCDate());
  const dow = cron.daysOfWeek.has(date.getUTCDay());
  if (cron.domWildcard && cron.dowWildcard) return true;
  if (cron.domWildcard) return dow;
  if (cron.dowWildcard) return dom;
  return dom || dow;
}

/** Next matching UTC minute strictly after `from`. */
export function getNextCronRun(expression: string, from: Date = new Date()): Date {
  const cron = parseCron(expression);
  const start = new Date(from.getTime());
  start.setUTCSeconds(0, 0);
  start.setUTCMinutes(start.getUTCMinutes() + 1);
  // 366 days covers annual schedules while still bound-checking bad input.
  const limit = start.getTime() + 366 * 24 * 60 * 60 * 1000;
  const cursor = start;
  while (cursor.getTime() <= limit) {
    if (!cron.months.has(cursor.getUTCMonth() + 1)) {
      cursor.setUTCMonth(cursor.getUTCMonth() + 1, 1);
      cursor.setUTCHours(0, 0, 0, 0);
      continue;
    }
    if (!dayMatches(cron, cursor)) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      cursor.setUTCHours(0, 0, 0, 0);
      continue;
    }
    if (!cron.hours.has(cursor.getUTCHours())) {
      cursor.setUTCHours(cursor.getUTCHours() + 1, 0, 0, 0);
      continue;
    }
    if (!cron.minutes.has(cursor.getUTCMinutes())) {
      cursor.setUTCMinutes(cursor.getUTCMinutes() + 1, 0, 0);
      continue;
    }
    return new Date(cursor.getTime());
  }
  throw new Error(`Cron expression does not match within a year: ${expression}`);
}
