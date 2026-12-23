import { describe, expect, it } from "vitest";

import { normalizeRequestedDeadline } from "@/features/agent/schemas";

describe("normalizeRequestedDeadline", () => {
  it("returns undefined for missing or blank deadlines", () => {
    expect(normalizeRequestedDeadline(undefined)).toBeUndefined();
    expect(normalizeRequestedDeadline(null)).toBeUndefined();
    expect(normalizeRequestedDeadline("")).toBeUndefined();
    expect(normalizeRequestedDeadline("   ")).toBeUndefined();
  });

  it("keeps valid ISO dates and trims ISO datetimes to the date part", () => {
    expect(normalizeRequestedDeadline("2027-01-05")).toBe("2027-01-05");
    expect(normalizeRequestedDeadline("2027-01-05T12:30:00Z")).toBe("2027-01-05");
  });

  it("rejects impossible ISO dates instead of rolling them over", () => {
    expect(normalizeRequestedDeadline("2026-02-30")).toBeUndefined();
    expect(normalizeRequestedDeadline("2026-13-01")).toBeUndefined();
  });

  it("normalizes free-text chat deadlines to ISO dates", () => {
    const year = new Date().getFullYear();
    expect(normalizeRequestedDeadline("Dec 29")).toBe(`${year}-12-29`);
    expect(normalizeRequestedDeadline("Dec 29, 2026")).toBe("2026-12-29");
  });

  it("drops unparseable free text instead of failing the submission", () => {
    expect(normalizeRequestedDeadline("next week")).toBeUndefined();
    expect(normalizeRequestedDeadline("as soon as possible")).toBeUndefined();
  });
});
