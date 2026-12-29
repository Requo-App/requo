import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { and, asc, eq, inArray } from "drizzle-orm";

vi.mock("@/lib/db/client", async () => {
  const { testDb } = await import("../support/db");
  return { db: testDb };
});

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => ({
    get: (name: string) => (name === "user-agent" ? "co-scope-test/1" : "203.0.113.30"),
  })),
}));

vi.mock("@/lib/email/transactional", () => ({
  sendApprovalEmail: vi.fn().mockResolvedValue(undefined),
  sendChangeOrderEmail: vi.fn().mockResolvedValue(undefined),
}));

import { decideChangeOrderByToken } from "@/features/change-orders/mutations";
import { hashOpaqueToken } from "@/lib/security/tokens";
import {
  analyticsEvents,
  approvalChains,
  approvals,
  auditLogs,
  businesses,
  businessNotifications,
  changeOrderLines,
  changeOrders,
  paymentScheduleItems,
  paymentSchedules,
  publicActionEvents,
  quotes,
  type PaymentScheduleItemCategory,
} from "@/lib/db/schema";
import { closeTestDb, testDb } from "@/tests/support/db";
import {
  cleanupWorkflowFixture,
  createWorkflowFixture,
  getWorkflowFixtureIds,
  type WorkflowFixtureIds,
} from "@/tests/support/fixtures/workflow";
import { derivePerFilePrefix } from "@/tests/support/prefix";

const prefix = derivePerFilePrefix(import.meta.url);
const token = `${prefix}_customer_token`;
const now = new Date("2026-06-10T12:00:00Z");
let ids: WorkflowFixtureIds;

type ScheduleSeedItem = {
  suffix: string;
  category: PaymentScheduleItemCategory;
  label: string;
  amountCents?: number;
  percentBps?: number;
  computedAmountCents: number;
};

type DeltaSeed = {
  targetScheduleItemId: string;
  change: "add" | "modify" | "remove";
  after?: Record<string, unknown>;
};

async function cleanupChangeOrderRows() {
  const fixtureIds = getWorkflowFixtureIds(prefix);
  const businessIds = [
    fixtureIds.businessId,
    fixtureIds.otherBusinessId,
    fixtureIds.archivedBusinessId,
  ];

  await testDb.delete(changeOrderLines).where(inArray(changeOrderLines.businessId, businessIds));
  await testDb.delete(changeOrders).where(inArray(changeOrders.businessId, businessIds));
  await testDb.delete(approvals).where(inArray(approvals.businessId, businessIds));
  await testDb.delete(approvalChains).where(inArray(approvalChains.businessId, businessIds));
  await testDb
    .delete(publicActionEvents)
    .where(eq(publicActionEvents.action, "approval-respond"));
  await cleanupWorkflowFixture(prefix);
}

async function createQuote(suffix: string, totalInCents: number, version = 1) {
  const id = `${prefix}_quote_${suffix}`;
  await testDb.insert(quotes).values({
    id,
    businessId: ids.businessId,
    quoteNumber: suffix,
    title: "Change order quote",
    customerName: "CO Customer",
    customerEmail: "co-customer@example.com",
    publicToken: `${id}_token`,
    status: "sent",
    validUntil: "2099-12-31",
    sentAt: new Date("2026-01-01T12:00:00Z"),
    subtotalInCents: totalInCents,
    totalInCents,
    version,
  });
  return id;
}

async function createAcceptedSchedule(
  suffix: string,
  quoteId: string,
  totalInCents: number,
  items: ScheduleSeedItem[],
) {
  const scheduleId = `${prefix}_schedule_${suffix}`;
  await testDb.insert(paymentSchedules).values({
    id: scheduleId,
    businessId: ids.businessId,
    quoteId,
    version: 1,
    state: "accepted",
    quoteTotalCents: totalInCents,
    displayTotalCents: totalInCents,
    recipeVersion: 1,
    createdByUserId: ids.ownerUserId,
    createdAt: now,
    updatedAt: now,
  });

  const itemIds = new Map<string, string>();
  await testDb.insert(paymentScheduleItems).values(
    items.map((item, position) => {
      const itemId = `${prefix}_item_${suffix}_${item.suffix}`;
      itemIds.set(item.suffix, itemId);
      return {
        id: itemId,
        businessId: ids.businessId,
        scheduleId,
        position,
        category: item.category,
        label: item.label,
        amountCents: item.amountCents ?? null,
        percentBps: item.percentBps ?? null,
        computedAmountCents: item.computedAmountCents,
        dueDate: null,
        dueCondition: "On milestone",
        createdAt: now,
        updatedAt: now,
      };
    }),
  );

  return { scheduleId, itemIds };
}

async function createPendingChangeOrder(input: {
  suffix: string;
  quoteId: string;
  baseQuoteVersion?: number;
  deltas: DeltaSeed[];
}) {
  const chainId = `${prefix}_chain_${input.suffix}`;
  const approvalId = `${prefix}_approval_${input.suffix}`;
  const changeOrderId = `${prefix}_co_${input.suffix}`;

  await testDb.insert(approvalChains).values({
    id: chainId,
    businessId: ids.businessId,
    subjectType: "final_count",
    quoteId: input.quoteId,
    createdByUserId: ids.ownerUserId,
    createdAt: now,
  });
  await testDb.insert(approvals).values({
    id: approvalId,
    businessId: ids.businessId,
    chainId,
    version: 1,
    state: "pending",
    recipeKind: "approval",
    recipeVersion: 1,
    snapshot: { title: "Final count" },
    snapshotHash: `${prefix}_snapshot_hash_${input.suffix}`,
    customerTokenHash: hashOpaqueToken(token),
    createdAt: now,
    updatedAt: now,
  });
  await testDb.insert(changeOrders).values({
    id: changeOrderId,
    businessId: ids.businessId,
    quoteId: input.quoteId,
    coNumber: 1,
    displayNumber: `CO-${input.suffix}`,
    state: "pending_approval",
    baseQuoteVersion: input.baseQuoteVersion ?? 1,
    reason: "Customer asked to revise the payment schedule.",
    approvalChainId: chainId,
    actorUserId: ids.ownerUserId,
    createdAt: now,
    updatedAt: now,
  });

  if (input.deltas.length > 0) {
    await testDb.insert(changeOrderLines).values(
      input.deltas.map((delta, position) => ({
        id: `${prefix}_line_${input.suffix}_${position}`,
        businessId: ids.businessId,
        changeOrderId,
        targetKind: "schedule_item" as const,
        targetQuoteItemId: null,
        targetBlockId: null,
        targetScheduleItemId: delta.targetScheduleItemId,
        change: delta.change,
        position,
        beforeSnapshot: null,
        afterSnapshot: delta.after ?? null,
        payload: null,
        createdAt: now,
      })),
    );
  }

  return { chainId, approvalId, changeOrderId };
}

function decide() {
  return decideChangeOrderByToken({
    token,
    decision: "approved",
    approverName: "CO Customer",
    now,
  });
}

async function expectNoDecisionSideEffects(businessId: string) {
  const approvalRows = await testDb
    .select({ state: approvals.state })
    .from(approvals)
    .where(eq(approvals.businessId, businessId));
  expect(approvalRows.every((row) => row.state === "pending")).toBe(true);

  const changeOrderRows = await testDb
    .select({ state: changeOrders.state })
    .from(changeOrders)
    .where(eq(changeOrders.businessId, businessId));
  expect(changeOrderRows.every((row) => row.state === "pending_approval")).toBe(true);

  const notifications = await testDb
    .select({ id: businessNotifications.id })
    .from(businessNotifications)
    .where(eq(businessNotifications.businessId, businessId));
  expect(notifications).toHaveLength(0);

  const auditRows = await testDb
    .select({ action: auditLogs.action })
    .from(auditLogs)
    .where(eq(auditLogs.businessId, businessId));
  expect(auditRows).toHaveLength(0);

  const analyticsRows = await testDb
    .select({ id: analyticsEvents.id })
    .from(analyticsEvents)
    .where(eq(analyticsEvents.businessId, businessId));
  expect(analyticsRows).toHaveLength(0);
}

describe("change order approval decisions", () => {
  beforeEach(async () => {
    await cleanupChangeOrderRows();
    ids = await createWorkflowFixture(prefix);
    await testDb
      .update(businesses)
      .set({ notifyInAppOnApproval: true, notifyInAppOnChangeOrder: true })
      .where(eq(businesses.id, ids.businessId));
  }, 30_000);

  afterAll(async () => {
    await cleanupChangeOrderRows();
    await closeTestDb();
  }, 30_000);

  it("rolls back the approval decision when the quote changed since the change order was proposed", async () => {
    const quoteId = await createQuote("version_mismatch", 10_000, 2);
    const { itemIds } = await createAcceptedSchedule("version_mismatch", quoteId, 10_000, [
      { suffix: "a", category: "deposit", label: "Deposit", amountCents: 4_000, computedAmountCents: 4_000 },
      { suffix: "b", category: "balance", label: "Balance", amountCents: 6_000, computedAmountCents: 6_000 },
    ]);
    await createPendingChangeOrder({
      suffix: "version_mismatch",
      quoteId,
      baseQuoteVersion: 1,
      deltas: [{ targetScheduleItemId: itemIds.get("a")!, change: "modify", after: { amountCents: 3_000 } }],
    });

    await expect(decide()).rejects.toThrow(/quote changed/i);
    await expectNoDecisionSideEffects(ids.businessId);
    await expect(
      testDb.select().from(paymentSchedules).where(eq(paymentSchedules.quoteId, quoteId)),
    ).resolves.toHaveLength(1);
  });

  it("rolls back the approval decision when schedule derivation fails", async () => {
    const quoteId = await createQuote("incoherent", 10_000);
    const { itemIds } = await createAcceptedSchedule("incoherent", quoteId, 10_000, [
      { suffix: "a", category: "deposit", label: "Deposit", amountCents: 4_000, computedAmountCents: 4_000 },
      { suffix: "b", category: "balance", label: "Balance", amountCents: 6_000, computedAmountCents: 6_000 },
    ]);
    await createPendingChangeOrder({
      suffix: "incoherent",
      quoteId,
      deltas: [{ targetScheduleItemId: itemIds.get("a")!, change: "modify", after: { amountCents: 5_000 } }],
    });

    await expect(decide()).rejects.toThrow(/incoherent/i);
    await expectNoDecisionSideEffects(ids.businessId);
    await expect(
      testDb.select().from(paymentSchedules).where(eq(paymentSchedules.quoteId, quoteId)),
    ).resolves.toHaveLength(1);
  });

  it("finalizes the change order, derives schedule v2, and records side effects after commit", async () => {
    const quoteId = await createQuote("approved", 10_000);
    const { itemIds } = await createAcceptedSchedule("approved", quoteId, 10_000, [
      { suffix: "a", category: "deposit", label: "Deposit", amountCents: 4_000, computedAmountCents: 4_000 },
      { suffix: "b", category: "balance", label: "Balance", amountCents: 6_000, computedAmountCents: 6_000 },
    ]);
    const { changeOrderId } = await createPendingChangeOrder({
      suffix: "approved",
      quoteId,
      deltas: [
        { targetScheduleItemId: itemIds.get("a")!, change: "modify", after: { amountCents: 3_000 } },
        { targetScheduleItemId: itemIds.get("b")!, change: "modify", after: { amountCents: 7_000 } },
      ],
    });

    await expect(decide()).resolves.toEqual({
      changeOrderId,
      state: "approved",
      finalized: true,
    });

    const [co] = await testDb.select().from(changeOrders).where(eq(changeOrders.id, changeOrderId));
    expect(co.state).toBe("approved");
    expect(co.decidedAt?.toISOString()).toBe(now.toISOString());

    const [approval] = await testDb
      .select()
      .from(approvals)
      .where(eq(approvals.chainId, co.approvalChainId!));
    expect(approval.state).toBe("approved");

    const schedules = await testDb
      .select()
      .from(paymentSchedules)
      .where(eq(paymentSchedules.quoteId, quoteId))
      .orderBy(asc(paymentSchedules.version));
    expect(schedules.map((schedule) => schedule.version)).toEqual([1, 2]);
    expect(schedules[1].state).toBe("accepted");
    expect(schedules[1].displayTotalCents).toBe(10_000);

    const v2Items = await testDb
      .select()
      .from(paymentScheduleItems)
      .where(eq(paymentScheduleItems.scheduleId, schedules[1].id))
      .orderBy(asc(paymentScheduleItems.position));
    expect(v2Items.map((item) => [item.label, item.computedAmountCents])).toEqual([
      ["Deposit", 3_000],
      ["Balance", 7_000],
    ]);

    const notifications = await testDb
      .select({ type: businessNotifications.type })
      .from(businessNotifications)
      .where(eq(businessNotifications.businessId, ids.businessId));
    expect(new Set(notifications.map((row) => row.type))).toEqual(
      new Set(["approval_approved", "change_order_decided"]),
    );

    const analytics = await testDb
      .select({ eventType: analyticsEvents.eventType })
      .from(analyticsEvents)
      .where(eq(analyticsEvents.businessId, ids.businessId));
    expect(new Set(analytics.map((row) => row.eventType))).toEqual(
      new Set(["approval_approved", "change_order_approved"]),
    );

    const audit = await testDb
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.businessId, ids.businessId));
    expect(new Set(audit.map((row) => row.action))).toEqual(
      new Set(["approval.decided", "change_order.decided"]),
    );
  });

  it("targets schedule items by stable source row across remove/add splices", async () => {
    const quoteId = await createQuote("splice", 10_000);
    const { itemIds } = await createAcceptedSchedule("splice", quoteId, 10_000, [
      { suffix: "a", category: "deposit", label: "Deposit", amountCents: 3_000, computedAmountCents: 3_000 },
      { suffix: "b", category: "balance", label: "Balance", amountCents: 7_000, computedAmountCents: 7_000 },
    ]);
    await createPendingChangeOrder({
      suffix: "splice",
      quoteId,
      deltas: [
        { targetScheduleItemId: itemIds.get("a")!, change: "remove" },
        {
          targetScheduleItemId: "ignored-add-target",
          change: "add",
          after: {
            category: "milestone",
            label: "Added phase",
            amountCents: 4_000,
            dueCondition: "On added milestone",
          },
        },
        { targetScheduleItemId: itemIds.get("b")!, change: "modify", after: { amountCents: 6_000 } },
      ],
    });

    await expect(decide()).resolves.toMatchObject({ finalized: true, state: "approved" });

    const [v2] = await testDb
      .select()
      .from(paymentSchedules)
      .where(and(eq(paymentSchedules.quoteId, quoteId), eq(paymentSchedules.version, 2)));
    const items = await testDb
      .select()
      .from(paymentScheduleItems)
      .where(eq(paymentScheduleItems.scheduleId, v2.id))
      .orderBy(asc(paymentScheduleItems.position));

    expect(items.map((item) => [item.label, item.amountCents, item.computedAmountCents])).toEqual([
      ["Balance", 6_000, 6_000],
      ["Added phase", 4_000, 4_000],
    ]);
  });

  it("switches a modified schedule item from fixed to percentage", async () => {
    const quoteId = await createQuote("fixed_to_percent", 10_000);
    const { itemIds } = await createAcceptedSchedule("fixed_to_percent", quoteId, 10_000, [
      { suffix: "a", category: "deposit", label: "Deposit", amountCents: 5_000, computedAmountCents: 5_000 },
      { suffix: "b", category: "balance", label: "Balance", amountCents: 5_000, computedAmountCents: 5_000 },
    ]);
    await createPendingChangeOrder({
      suffix: "fixed_to_percent",
      quoteId,
      deltas: [
        { targetScheduleItemId: itemIds.get("a")!, change: "modify", after: { percentBps: 5_000 } },
        { targetScheduleItemId: itemIds.get("b")!, change: "modify", after: { percentBps: 5_000 } },
      ],
    });

    await expect(decide()).resolves.toMatchObject({ finalized: true });

    const [v2] = await testDb
      .select()
      .from(paymentSchedules)
      .where(and(eq(paymentSchedules.quoteId, quoteId), eq(paymentSchedules.version, 2)));
    const items = await testDb
      .select()
      .from(paymentScheduleItems)
      .where(eq(paymentScheduleItems.scheduleId, v2.id))
      .orderBy(asc(paymentScheduleItems.position));

    expect(
      items.map((item) => [item.amountCents, item.percentBps, item.computedAmountCents]),
    ).toEqual([
      [null, 5_000, 5_000],
      [null, 5_000, 5_000],
    ]);
  });

  it("switches a modified schedule item from percentage to fixed", async () => {
    const quoteId = await createQuote("percent_to_fixed", 10_000);
    const { itemIds } = await createAcceptedSchedule("percent_to_fixed", quoteId, 10_000, [
      { suffix: "a", category: "deposit", label: "Deposit", percentBps: 5_000, computedAmountCents: 5_000 },
      { suffix: "b", category: "balance", label: "Balance", percentBps: 5_000, computedAmountCents: 5_000 },
    ]);
    await createPendingChangeOrder({
      suffix: "percent_to_fixed",
      quoteId,
      deltas: [
        { targetScheduleItemId: itemIds.get("a")!, change: "modify", after: { amountCents: 4_000 } },
        { targetScheduleItemId: itemIds.get("b")!, change: "modify", after: { amountCents: 6_000 } },
      ],
    });

    await expect(decide()).resolves.toMatchObject({ finalized: true });

    const [v2] = await testDb
      .select()
      .from(paymentSchedules)
      .where(and(eq(paymentSchedules.quoteId, quoteId), eq(paymentSchedules.version, 2)));
    const items = await testDb
      .select()
      .from(paymentScheduleItems)
      .where(eq(paymentScheduleItems.scheduleId, v2.id))
      .orderBy(asc(paymentScheduleItems.position));

    expect(
      items.map((item) => [item.amountCents, item.percentBps, item.computedAmountCents]),
    ).toEqual([
      [4_000, null, 4_000],
      [6_000, null, 6_000],
    ]);
  });

  it("rejects a modified schedule item that sets both an amount and a percentage", async () => {
    const quoteId = await createQuote("both_fields", 10_000);
    const { itemIds } = await createAcceptedSchedule("both_fields", quoteId, 10_000, [
      { suffix: "a", category: "deposit", label: "Deposit", amountCents: 5_000, computedAmountCents: 5_000 },
      { suffix: "b", category: "balance", label: "Balance", amountCents: 5_000, computedAmountCents: 5_000 },
    ]);
    await createPendingChangeOrder({
      suffix: "both_fields",
      quoteId,
      deltas: [
        {
          targetScheduleItemId: itemIds.get("a")!,
          change: "modify",
          after: { amountCents: 5_000, percentBps: 5_000 },
        },
      ],
    });

    await expect(decide()).rejects.toThrow(/exactly one/i);
    await expectNoDecisionSideEffects(ids.businessId);
  });
});
