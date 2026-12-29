import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";

import { writeAuditLog } from "@/features/audit/mutations";
import {
  assertApprovalDecisionRateLimit,
  decideApprovalByTokenInTransaction,
  recordApprovalDecisionAnalytics,
} from "@/features/approvals/mutations";
import { notifyChangeOrderEvent } from "@/features/change-orders/notifications";
import { db } from "@/lib/db/client";
import {
  changeOrderLines,
  changeOrders,
  paymentScheduleItems,
  paymentSchedules,
  quotes,
  type ChangeOrder,
} from "@/lib/db/schema";
import { newEntityId } from "@/lib/ids";
import { recordAnalyticsEvent } from "@/features/analytics/tracking";
import { hashOpaqueToken } from "@/lib/security/tokens";

type DatabaseTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Business composes a draft CO (staff+). Many drafts allowed. */

/** Draft-only delta editing with before-snapshots captured server-side. */

/**
 * Submit a draft: acquires the single-pending slot (partial unique; others
 * wait) and opens the P1 final-count approval carrying the delta view.
 */

/**
 * Customer decides via the linked P1 token, then the CO finalizes.
 * `baseQuoteVersion` mismatch ⇒ rebase path, never silent apply.
 */
export async function decideChangeOrderByToken(input: {
  token: string;
  decision: "approved" | "rejected";
  approverName?: string | null;
  approverEmail?: string | null;
  comment?: string | null;
  now?: Date;
}) {
  const allowed = await assertApprovalDecisionRateLimit(input.token);

  if (!allowed) {
    throw new Error("Too many attempts. Please try again later.");
  }

  const now = input.now ?? new Date();

  // The approval decision and CO finalization share one transaction so a
  // failed finalization (quote moved, schedule incoherent) leaves the
  // approval pending instead of half-applied.
  const { p1, finalized } = await db.transaction(async (tx) => {
    const p1 = await decideApprovalByTokenInTransaction(
      tx,
      {
        token: input.token,
        decision: input.decision === "approved" ? "approved" : "changes_requested",
        approverName: input.approverName,
        approverEmail: input.approverEmail,
        comment: input.comment ?? (input.decision === "rejected" ? "Declined." : null),
        now,
      },
      now,
    );

    const [co] = await tx
      .select()
      .from(changeOrders)
      .where(eq(changeOrders.approvalChainId, p1.chainId))
      .limit(1);

    if (!co || co.state !== "pending_approval") {
      return {
        p1,
        finalized: { changeOrderId: co?.id ?? null, state: co?.state ?? null, finalized: false as const },
      };
    }

    if (p1.state === "approved") {
      const [quote] = await tx
        .select({ version: quotes.version, totalInCents: quotes.totalInCents })
        .from(quotes)
        .where(and(eq(quotes.id, co.quoteId), eq(quotes.businessId, co.businessId)))
        .limit(1);

      if (!quote) throw new Error("Quote not found.");

      if (quote.version !== co.baseQuoteVersion) {
        throw new Error("The quote changed since this change was proposed. The business must rebase it before it can apply.");
      }

      await tx
        .update(changeOrders)
        .set({ state: "approved", decidedAt: now, updatedAt: now })
        .where(and(eq(changeOrders.id, co.id), eq(changeOrders.state, "pending_approval")));

      await deriveScheduleV2ForApprovedCO(tx, co, now);

      await writeAuditLog(tx, {
        businessId: co.businessId,
        actorUserId: null,
        entityType: "quote",
        entityId: co.quoteId,
        action: "change_order.decided",
        metadata: { changeOrderId: co.id, displayNumber: co.displayNumber, decision: "approved", actor: "customer" },
        createdAt: now,
      });

      return {
        p1,
        finalized: { changeOrderId: co.id, state: "approved" as const, finalized: true as const },
      };
    }

    if (p1.state === "changes_requested") {
      await tx
        .update(changeOrders)
        .set({ state: "rejected", decidedAt: now, updatedAt: now })
        .where(and(eq(changeOrders.id, co.id), eq(changeOrders.state, "pending_approval")));

      await writeAuditLog(tx, {
        businessId: co.businessId,
        actorUserId: null,
        entityType: "quote",
        entityId: co.quoteId,
        action: "change_order.decided",
        metadata: { changeOrderId: co.id, displayNumber: co.displayNumber, decision: "rejected", actor: "customer" },
        createdAt: now,
      });

      return {
        p1,
        finalized: { changeOrderId: co.id, state: "rejected" as const, finalized: true as const },
      };
    }

    return {
      p1,
      finalized: { changeOrderId: co.id, state: co.state, finalized: false as const },
    };
  });

  await recordApprovalDecisionAnalytics(p1, now);

  if (finalized.finalized && finalized.changeOrderId) {
    const [co] = await db
      .select()
      .from(changeOrders)
      .where(eq(changeOrders.id, finalized.changeOrderId))
      .limit(1);

    if (co) {
      const [quote] = await db
        .select({ customerEmail: quotes.customerEmail, customerName: quotes.customerName })
        .from(quotes)
        .where(eq(quotes.id, co.quoteId))
        .limit(1);

      await notifyChangeOrderEvent({
        businessId: co.businessId,
        type: "change_order_decided",
        title: `Change ${co.displayNumber} ${finalized.state}`,
        summary: co.reason.slice(0, 200),
        quoteId: co.quoteId,
        customerEmail: null,
        customerName: quote?.customerName ?? null,
        displayNumber: co.displayNumber,
        changeOrderId: co.id,
        decision: finalized.state === "approved" ? "approved" : "rejected",
      });

      await recordAnalyticsEvent({
        businessId: co.businessId,
        quoteId: co.quoteId,
        eventType: finalized.state === "approved" ? "change_order_approved" : "change_order_rejected",
        visitorHash: hashOpaqueToken(`${co.businessId}:customer:${co.id}`),
        occurredAt: now,
        metadata: { changeOrderId: co.id, actor: "customer" },
      }).catch(() => undefined);
    }
  }

  return finalized;
}

/**
 * Schedule v2 derivation (P5-02): approved schedule deltas produce a new
 * accepted schedule version. v1 rows are never touched — historical truth.
 */
async function deriveScheduleV2ForApprovedCO(
  tx: DatabaseTransaction,
  co: ChangeOrder,
  now: Date,
) {
  const { computeScheduleCoherence } = await import("@/features/payment-schedules/coherence");

  const deltas = await tx
    .select()
    .from(changeOrderLines)
    .where(
      and(
        eq(changeOrderLines.changeOrderId, co.id),
        eq(changeOrderLines.targetKind, "schedule_item"),
      ),
    )
    .orderBy(asc(changeOrderLines.position));

  if (deltas.length === 0) return null;

  const current = await tx
    .select()
    .from(paymentSchedules)
    .where(
      and(
        eq(paymentSchedules.businessId, co.businessId),
        eq(paymentSchedules.quoteId, co.quoteId),
      ),
    )
    .orderBy(desc(paymentSchedules.version))
    .limit(1);

  const latest = current[0];
  if (!latest || latest.state !== "accepted") {
    throw new Error("Schedule changes require an accepted schedule.");
  }

  const [quote] = await tx
    .select({ totalInCents: quotes.totalInCents })
    .from(quotes)
    .where(eq(quotes.id, co.quoteId))
    .limit(1);

  const existingItems = await tx
    .select()
    .from(paymentScheduleItems)
    .where(eq(paymentScheduleItems.scheduleId, latest.id))
    .orderBy(asc(paymentScheduleItems.position));

  const nextItems: Array<{
    sourceId: string | null;
    category: string;
    label: string;
    amountCents: number | null;
    percentBps: number | null;
    dueDate: string | null;
    dueCondition: string | null;
  }> = existingItems.map((item) => ({
    sourceId: item.id,
    category: item.category,
    label: item.label,
    amountCents: item.amountCents,
    percentBps: item.percentBps,
    dueDate: item.dueDate,
    dueCondition: item.dueCondition,
  }));

  for (const delta of deltas) {
    const after = (delta.afterSnapshot ?? delta.payload ?? {}) as Record<string, unknown>;

    if (delta.change === "add") {
      nextItems.push({
        sourceId: null,
        category: String(after["category"] ?? "milestone"),
        label: String(after["label"] ?? "Added item"),
        amountCents: after["amountCents"] != null ? Number(after["amountCents"]) : null,
        percentBps: after["percentBps"] != null ? Number(after["percentBps"]) : null,
        dueDate: after["dueDate"] != null ? String(after["dueDate"]) : null,
        dueCondition: after["dueCondition"] != null ? String(after["dueCondition"]) : null,
      });
      continue;
    }

    // Target by stable source row id: earlier add/remove deltas shift
    // positions, so index lookup against the original array is wrong.
    const index = nextItems.findIndex(
      (item) => item.sourceId !== null && item.sourceId === delta.targetScheduleItemId,
    );

    if (index === -1) {
      throw new Error("Schedule change target no longer exists.");
    }

    if (delta.change === "remove") {
      nextItems.splice(index, 1);
      continue;
    }

    const current2 = nextItems[index];
    let amountCents = current2.amountCents;
    let percentBps = current2.percentBps;
    const afterAmountSet = after["amountCents"] != null;
    const afterPercentSet = after["percentBps"] != null;

    if (afterAmountSet) {
      amountCents = Number(after["amountCents"]);
      percentBps = afterPercentSet ? Number(after["percentBps"]) : null;
    } else if (afterPercentSet) {
      percentBps = Number(after["percentBps"]);
      amountCents = null;
    }

    nextItems[index] = {
      sourceId: current2.sourceId,
      category: after["category"] != null ? String(after["category"]) : current2.category,
      label: after["label"] != null ? String(after["label"]) : current2.label,
      amountCents,
      percentBps,
      dueDate: after["dueDate"] != null ? String(after["dueDate"]) : current2.dueDate,
      dueCondition: after["dueCondition"] != null ? String(after["dueCondition"]) : current2.dueCondition,
    };
  }

  const coherence = computeScheduleCoherence(nextItems, quote?.totalInCents ?? latest.quoteTotalCents);

  if (!coherence.ok) {
    throw new Error(`Schedule change is incoherent: ${coherence.errors.join("; ")}`);
  }

  const [v2] = await tx
    .insert(paymentSchedules)
    .values({
      id: newEntityId(),
      businessId: co.businessId,
      quoteId: co.quoteId,
      version: latest.version + 1,
      state: "accepted",
      quoteTotalCents: quote?.totalInCents ?? latest.quoteTotalCents,
      displayTotalCents: coherence.totalCents,
      recipeVersion: latest.recipeVersion,
      createdByUserId: co.actorUserId,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  if (coherence.items.length > 0) {
    await tx.insert(paymentScheduleItems).values(
      coherence.items.map((item, position) => ({
        id: newEntityId(),
        businessId: co.businessId,
        scheduleId: v2.id,
        position,
        category: item.category,
        label: item.label,
        amountCents: item.amountCents,
        percentBps: item.percentBps,
        computedAmountCents: item.computedAmountCents,
        dueDate: item.dueDate,
        dueCondition: item.dueCondition,
        createdAt: now,
        updatedAt: now,
      })),
    );
  }

  return v2;
}

/** Withdraw a draft or pending CO (staff+). Pending withdrawal frees the slot. */

/** Cancel a pending CO on behalf of the business (manager+). */

/** Delete a draft CO (staff+). Decided rows are never deleted. */

/**
 * Rebase after a `baseQuoteVersion` mismatch: refreshes before-snapshots from
 * current targets and pins the current quote version. An explicit action —
 * never silent.
 */
