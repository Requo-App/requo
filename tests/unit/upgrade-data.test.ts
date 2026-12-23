import { describe, expect, it } from "vitest";
import {
  compareSnapshots,
  validateCapturedSnapshot,
} from "../../scripts/test/upgrade-data.mjs";

function snapshot(overrides: Record<string, unknown[]> = {}) {
  return {
    version: 1,
    tables: {
      users: [{ id: "u1", name: "Owner", email: "owner@example.com", email_verified: false, role: "user" }],
      businesses: [{ id: "b1", slug: "acme", name: "Acme" }],
      members: [{ id: "m1", business_id: "b1", user_id: "u1", role: "owner" }],
      inquiries: [{ id: "i1", business_id: "b1", customer_name: "Customer", customer_email: "c@example.com", details: "Work", status: "new" }],
      quotes: [{ id: "q1", business_id: "b1", inquiry_id: "i1", quote_number: "Q-1", status: "sent", total_in_cents: 15000, customer_name: "Customer", customer_email: "c@example.com" }],
      quoteItems: [{ id: "qi1", business_id: "b1", quote_id: "q1", description: "Work", quantity: 1, unit_price_in_cents: 15000, line_total_in_cents: 15000 }],
      ...overrides,
    },
  };
}

describe("upgrade data snapshot", () => {
  it("rejects a snapshot that lacks core rows or a sent quote", () => {
    expect(() => validateCapturedSnapshot(snapshot())).not.toThrow();
    expect(() =>
      validateCapturedSnapshot(snapshot({ quotes: [{ id: "q1", status: "draft" }] })),
    ).toThrow("sent quote");
    expect(() => validateCapturedSnapshot(snapshot({ inquiries: [] }))).toThrow(
      "inquiries rows",
    );
  });

  it("accepts unchanged rows when the upgraded app adds new rows", () => {
    const expected = snapshot();
    const actual = snapshot({
      inquiries: [...expected.tables.inquiries, { id: "i2", status: "new" }],
    });
    expect(compareSnapshots(expected, actual)).toEqual([]);
  });

  it("reports missing rows and changed columns", () => {
    const expected = snapshot();
    const actual = snapshot({
      users: [{ ...expected.tables.users[0], email: "changed@example.com" }],
      quotes: [],
    });
    const errors = compareSnapshots(expected, actual);
    expect(errors).toContain("quotes: expected at least 1 rows, found 0");
    expect(errors.some((error: string) => error.includes("quotes: row q1 is missing"))).toBe(true);
    expect(errors.some((error: string) => error.includes('column email: expected "owner@example.com", got "changed@example.com"'))).toBe(true);
  });
});
