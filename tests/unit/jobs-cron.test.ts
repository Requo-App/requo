import { describe, expect, it } from "vitest";

import { getNextCronRun } from "@/lib/jobs/cron";

function iso(date: Date): string {
  return date.toISOString();
}

describe("getNextCronRun", () => {
  it("returns the next matching UTC minute strictly after the reference time", () => {
    const next = getNextCronRun(
      "0 8 * * *",
      new Date("2026-01-01T07:59:30.000Z"),
    );
    expect(iso(next)).toBe("2026-01-01T08:00:00.000Z");

    const following = getNextCronRun(
      "0 8 * * *",
      new Date("2026-01-01T08:00:00.000Z"),
    );
    expect(iso(following)).toBe("2026-01-02T08:00:00.000Z");
  });

  it("supports steps, ranges and weekday schedules", () => {
    expect(
      iso(
        getNextCronRun(
          "*/15 * * * *",
          new Date("2026-01-01T10:16:00.000Z"),
        ),
      ),
    ).toBe("2026-01-01T10:30:00.000Z");

    // 2026-01-01 is a Thursday; the next Monday is 2026-01-05.
    expect(
      iso(
        getNextCronRun(
          "0 9 * * 1",
          new Date("2026-01-01T00:00:00.000Z"),
        ),
      ),
    ).toBe("2026-01-05T09:00:00.000Z");

    expect(
      iso(
        getNextCronRun(
          "30 6 1-3 * *",
          new Date("2026-03-31T12:00:00.000Z"),
        ),
      ),
    ).toBe("2026-04-01T06:30:00.000Z");
  });

  it("matches either day-of-month or day-of-week when both are restricted", () => {
    // Friday Jan 2 (day-of-week) comes before Jan 13 (day-of-month).
    expect(
      iso(
        getNextCronRun(
          "0 0 13 * 5",
          new Date("2026-01-01T00:00:01.000Z"),
        ),
      ),
    ).toBe("2026-01-02T00:00:00.000Z");
  });

  it("rejects malformed expressions", () => {
    expect(() => getNextCronRun("not a cron", new Date())).toThrow();
    expect(() => getNextCronRun("61 * * * *", new Date())).toThrow();
    expect(() => getNextCronRun("*/0 * * * *", new Date())).toThrow();
  });
});
