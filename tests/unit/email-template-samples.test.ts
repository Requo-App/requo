import { describe, expect, it } from "vitest";

import {
  formatEmailTemplateSampleMoney,
  getEmailTemplateSampleItemsForBusinessType,
  getInvoiceEmailSampleMergeValues,
  getQuoteEmailSampleMergeValues,
} from "@/features/settings/email-templates-types";

describe("email template sample values", () => {
  it("personalizes the quote sample with the business name", () => {
    expect(getQuoteEmailSampleMergeValues("Acme Studio").businessName).toBe(
      "Acme Studio",
    );
    expect(getQuoteEmailSampleMergeValues(null).businessName).toBe(
      "Northline Home Services",
    );
    expect(getQuoteEmailSampleMergeValues("  ").businessName).toBe(
      "Northline Home Services",
    );
  });

  it("formats invoice sample amounts in the business currency", () => {
    const values = getInvoiceEmailSampleMergeValues("Acme Studio", "PHP");
    expect(values.businessName).toBe("Acme Studio");
    expect(values.totalAmount).toContain("2,500.00");
    expect(values.balanceDue).toContain("1,250.00");
    expect(values.totalAmount).not.toContain("$");
  });

  it("falls back to dollar formatting for unknown currency codes", () => {
    expect(formatEmailTemplateSampleMoney(100, "XX")).toBe("$1.00");
  });

  it("picks sample line items by business type", () => {
    expect(
      getEmailTemplateSampleItemsForBusinessType("contractor_home_improvement")[0]
        .description,
    ).toContain("Aircon");
    expect(
      getEmailTemplateSampleItemsForBusinessType("print_signage")[0].description,
    ).toContain("Tarpaulin");
    expect(
      getEmailTemplateSampleItemsForBusinessType(undefined)[0].description,
    ).toContain("Kitchen");
    expect(
      getEmailTemplateSampleItemsForBusinessType("unknown_type")[0].description,
    ).toContain("Kitchen");
  });
});
