import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";

vi.mock("@/lib/db/client", async () => ({
  db: (await import("../support/db")).testDb,
}));

vi.mock("@/lib/email/send-email", () => ({
  sendEmailWithFallback: vi.fn().mockResolvedValue({
    provider: "test",
    providerMessageId: "test-message",
  }),
}));

vi.mock("@/lib/email/senders", () => ({
  getEmailSender: () => "Requo <notifications@example.com>",
}));

vi.mock("@/lib/env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/env")>()),
  isAnalyticsScheduledReportEmailEnabled: true,
  isEmailConfigured: true,
}));

import { sendAnalyticsScheduledReports } from "@/features/analytics/jobs/scheduled-reports";
import {
  analyticsScheduledReports,
  businessSubscriptions,
} from "@/lib/db/schema";
import { sendEmailWithFallback } from "@/lib/email/send-email";
import { closeTestDb, testDb } from "@/tests/support/db";
import { derivePerFilePrefix } from "@/tests/support/prefix";
import {
  cleanupWorkflowFixture,
  createWorkflowFixture,
  type WorkflowFixtureIds,
} from "@/tests/support/fixtures/workflow";

const prefix = derivePerFilePrefix(import.meta.url);
let ids: WorkflowFixtureIds;

describe("analytics scheduled reports job", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    ids = await createWorkflowFixture(prefix);
    await testDb.insert(businessSubscriptions).values({
      id: `${prefix}_subscription`,
      businessId: ids.businessId,
      status: "active",
      plan: "pro",
      billingProvider: "polar",
      billingCurrency: "USD",
    });
  }, 30_000);

  afterAll(async () => {
    await cleanupWorkflowFixture(prefix);
    await closeTestDb();
  }, 30_000);

  it("resumes a split recipient list without sending twice", async () => {
    const reportId = `${prefix}_report`;
    const recipients = [
      "first@example.com",
      "second@example.com",
      "third@example.com",
    ];

    await testDb.insert(analyticsScheduledReports).values({
      id: reportId,
      businessId: ids.businessId,
      recipientEmails: recipients,
      schedule: "weekly",
      timezone: "UTC",
      enabled: true,
      lastSentAt: null,
    });

    const first = await sendAnalyticsScheduledReports({ limit: 1 });
    expect(first.sent).toBe(0);
    expect(first.nextCursor).not.toBeNull();

    let [row] = await testDb
      .select()
      .from(analyticsScheduledReports)
      .where(eq(analyticsScheduledReports.id, reportId));
    expect(row.lastSentAt).toBeNull();

    const second = await sendAnalyticsScheduledReports({
      cursor: first.nextCursor,
      limit: 1,
    });
    expect(second.nextCursor).not.toBeNull();

    [row] = await testDb
      .select()
      .from(analyticsScheduledReports)
      .where(eq(analyticsScheduledReports.id, reportId));
    expect(row.lastSentAt).toBeNull();

    const third = await sendAnalyticsScheduledReports({
      cursor: second.nextCursor,
      limit: 1,
    });
    expect(third.sent).toBe(1);
    expect(third.nextCursor).toBeNull();

    [row] = await testDb
      .select()
      .from(analyticsScheduledReports)
      .where(eq(analyticsScheduledReports.id, reportId));
    expect(row.lastSentAt).not.toBeNull();

    const sentTo = vi
      .mocked(sendEmailWithFallback)
      .mock.calls.map(([input]) => input.to);
    expect(sentTo).toEqual(recipients);
  });
});
