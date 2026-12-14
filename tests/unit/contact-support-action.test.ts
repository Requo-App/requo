import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  sendEmail: vi.fn(),
  rateLimit: vi.fn(),
  getOptionalSession: vi.fn(),
}));

vi.mock("@/lib/email", () => ({
  sendEmailWithFallback: mocks.sendEmail,
}));
vi.mock("@/lib/email/senders", () => ({
  getEmailSender: () => "Requo Support <support@requo.app>",
}));
vi.mock("@/lib/public-action-rate-limit", () => ({
  assertPublicActionRateLimit: mocks.rateLimit,
}));
vi.mock("@/lib/auth/session", () => ({
  getOptionalSession: mocks.getOptionalSession,
}));
vi.mock("@/lib/config/identity", () => ({
  getSupportEmail: () => "support@requo.app",
}));

import { contactSupport } from "@/features/support/actions/contact-support";

function formData(overrides: Record<string, string> = {}) {
  const data = new FormData();
  data.set("name", "Ada Lovelace");
  data.set("email", "ada@example.com");
  data.set("topic", "billing");
  data.set("message", "My invoice shows the wrong total.");
  for (const [key, value] of Object.entries(overrides)) {
    data.set(key, value);
  }
  return data;
}

describe("contactSupport action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rateLimit.mockResolvedValue(true);
    mocks.getOptionalSession.mockResolvedValue(null);
    mocks.sendEmail.mockResolvedValue({
      provider: "resend",
      providerMessageId: "msg-1",
      status: "sent",
    });
  });

  it("sends an escaped support email with a reply-to and topic label", async () => {
    const result = await contactSupport(
      {},
      formData({
        name: "<script>alert(1)</script>",
        message: "Please check <b>this</b> invoice.",
      }),
    );

    expect(result).toEqual({ success: true });
    expect(mocks.rateLimit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "contact-support",
        scope: "contact-support:ada@example.com",
      }),
    );
    const email = mocks.sendEmail.mock.calls[0][0];
    expect(email.to).toBe("support@requo.app");
    expect(email.replyTo).toBe("ada@example.com");
    expect(email.emailType).toBe("support");
    expect(email.subject).toContain("Billing or subscription");
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).toContain("&lt;b&gt;this&lt;/b&gt;");
    expect(email.text).toContain("Please check <b>this</b> invoice.");
  });

  it("includes the signed-in email from the session but ignores client context", async () => {
    mocks.getOptionalSession.mockResolvedValue({
      user: { email: "member@example.com" },
    });
    const data = formData();
    data.set("businessId", "another-tenant");

    await contactSupport({}, data);

    const email = mocks.sendEmail.mock.calls[0][0];
    expect(email.html).toContain("member@example.com");
    expect(email.html).not.toContain("another-tenant");
  });

  it("returns field errors without sending or rate-limiting invalid input", async () => {
    const result = await contactSupport({}, formData({ email: "not-an-email", message: "" }));

    expect(result.error).toBe("Please check the form for errors.");
    expect(result.fieldErrors?.email).toBeDefined();
    expect(result.fieldErrors?.message).toBeDefined();
    expect(mocks.rateLimit).not.toHaveBeenCalled();
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it("refuses a rate-limited sender", async () => {
    mocks.rateLimit.mockResolvedValue(false);

    const result = await contactSupport({}, formData());

    expect(result.error).toMatch(/already/);
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it("reports delivery failures instead of claiming success", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.sendEmail.mockRejectedValue(new Error("provider down"));

    const result = await contactSupport({}, formData());

    expect(result.success).toBeUndefined();
    expect(result.error).toMatch(/could not send/i);
    consoleSpy.mockRestore();
  });
});
