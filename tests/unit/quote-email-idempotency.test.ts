import { beforeEach, describe, expect, it, vi } from "vitest";

const sendBrandedEmail = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock("@/lib/email/transactional-shared", () => ({
  getConfigurationError: () => null,
  getRecipientKey: (email: string) => email,
  getFallbackReplyTo: () => undefined,
  logDeliverySkipped: vi.fn(),
  sendBrandedEmail,
}));
vi.mock("@/lib/env", () => ({ isEmailConfigured: true }));

import { sendQuoteEmail } from "@/lib/email/transactional-quote";

describe("sendQuoteEmail idempotency", () => {
  beforeEach(() => {
    sendBrandedEmail.mockClear();
  });

  it("includes the quote version in the idempotency key so revised sends notify again", async () => {
    await sendQuoteEmail({
      quoteId: "quote-1",
      version: 3,
      updatedAt: new Date("2026-12-22T00:00:00Z"),
      businessName: "Acme",
      customerName: "Casey",
      customerEmail: "casey@example.com",
      quoteNumber: "Q-0001",
      title: "Banner",
      publicQuoteUrl: "https://requo.test/quote/token",
      currency: "PHP",
      validUntil: "2027-01-05",
      subtotalInCents: 200_000,
      discountInCents: 0,
      totalInCents: 200_000,
      items: [],
    });

    expect(sendBrandedEmail).toHaveBeenCalledTimes(1);
    const [input] = sendBrandedEmail.mock.calls[0] as unknown as [
      { idempotencyKey: string; metadata?: { version?: number } },
    ];
    expect(input.idempotencyKey).toBe(
      "quote:quote-1:v3:sent:casey@example.com",
    );
    expect(input.metadata?.version).toBe(3);
  });
});
