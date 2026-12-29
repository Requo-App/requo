import { describe, expect, it } from "vitest";

import { computeScheduleCoherence } from "@/features/payment-schedules/coherence";

describe("payment schedule coherence", () => {
  it("rejects an all-percentage schedule whose basis points do not total 10000", () => {
    const under = computeScheduleCoherence(
      [
        { category: "deposit", label: "Deposit", percentBps: 5000, dueCondition: "On acceptance" },
        { category: "balance", label: "Balance", percentBps: 4999, dueCondition: "On delivery" },
      ],
      10_000,
    );

    expect(under.ok).toBe(false);
    expect(under.errors.join(" ")).toContain("10000bps");

    const over = computeScheduleCoherence(
      [
        { category: "deposit", label: "Deposit", percentBps: 5001, dueCondition: "On acceptance" },
        { category: "balance", label: "Balance", percentBps: 5000, dueCondition: "On delivery" },
      ],
      10_000,
    );

    expect(over.ok).toBe(false);
  });

  it("rejects mixed schedules whose exact total falls under or over the quote total", () => {
    const under = computeScheduleCoherence(
      [
        { category: "deposit", label: "Deposit", amountCents: 5_000, dueCondition: "On acceptance" },
        { category: "balance", label: "Balance", percentBps: 4_000, dueCondition: "On delivery" },
      ],
      10_000,
    );

    expect(under.ok).toBe(false);
    expect(under.errors.join(" ")).toContain("do not equal the quote total");

    const over = computeScheduleCoherence(
      [
        { category: "deposit", label: "Deposit", amountCents: 5_000, dueCondition: "On acceptance" },
        { category: "balance", label: "Balance", percentBps: 6_000, dueCondition: "On delivery" },
      ],
      10_000,
    );

    expect(over.ok).toBe(false);
  });

  it("accepts a balanced mixed schedule and computes percentage items from the quote total", () => {
    const result = computeScheduleCoherence(
      [
        { category: "deposit", label: "Deposit", amountCents: 5_000, dueCondition: "On acceptance" },
        { category: "balance", label: "Balance", percentBps: 5_000, dueCondition: "On delivery" },
      ],
      10_000,
    );

    expect(result.ok).toBe(true);
    expect(result.totalCents).toBe(10_000);
    expect(result.items.map((item) => item.computedAmountCents)).toEqual([5_000, 5_000]);
  });

  it("floors percentage items and assigns the rounding remainder to the last percentage item", () => {
    const result = computeScheduleCoherence(
      [
        { category: "deposit", label: "First", percentBps: 3_333, dueCondition: "On acceptance" },
        { category: "milestone", label: "Second", percentBps: 3_333, dueCondition: "In progress" },
        { category: "balance", label: "Last", percentBps: 3_334, dueCondition: "On delivery" },
      ],
      999,
    );

    expect(result.ok).toBe(true);
    expect(result.items.map((item) => item.computedAmountCents)).toEqual([332, 332, 335]);
    expect(result.items.reduce((sum, item) => sum + item.computedAmountCents, 0)).toBe(999);
  });

  it("handles explicit zero-percent items without treating them as fixed", () => {
    const result = computeScheduleCoherence(
      [
        { category: "deposit", label: "At signing", percentBps: 0, dueCondition: "On acceptance" },
        { category: "balance", label: "Balance", percentBps: 10_000, dueCondition: "On delivery" },
      ],
      12_345,
    );

    expect(result.ok).toBe(true);
    expect(result.items.map((item) => item.computedAmountCents)).toEqual([0, 12_345]);
  });
});
