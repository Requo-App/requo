/**
 * Follow-up mutation shared helpers: transaction typing, terminal-status
 * checks, recurrence termination, plan/assignee assertions, and the
 * create-validation error type.
 *
 * Extracted from `mutations.ts`, which is now a re-export barrel.
 */
import "server-only";

import { and, eq } from "drizzle-orm";

import { resolveEffectivePlanFromSubscriptionFields } from "@/lib/billing/subscription-service";
import { db } from "@/lib/db/client";
import {
  businessMembers,
  businessSubscriptions,
  inquiries,
  quotes,
} from "@/lib/db/schema";
import { hasFeatureAccess } from "@/lib/plans/entitlements";
import type { PlanTier } from "@/lib/plans/plans";
import { isTerminalQuoteStatus } from "@/lib/quote-status";

export type FollowUpTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// ---------------------------------------------------------------------------
// Terminal status helpers
// ---------------------------------------------------------------------------

export function isTerminalInquiryStatus(status: string): boolean {
  return ["won", "lost", "archived"].includes(status);
}

/**
 * Determines whether a recurring follow-up should stop generating new occurrences.
 *
 * Returns `true` when:
 * - terminationCondition is "count" and recurrenceCount >= recurrenceLimit
 * - terminationCondition is "terminal_status" and the linked inquiry/quote
 *   has reached a terminal status
 */
export async function shouldTerminateRecurrence(
  tx: FollowUpTransaction,
  followUp: {
    recurrence: string;
    recurrenceLimit: number | null;
    recurrenceCount: number;
    terminationCondition: string | null;
    inquiryId: string | null;
    quoteId: string | null;
  },
  businessId: string,
): Promise<boolean> {
  // Count-based termination
  if (
    followUp.terminationCondition === "count" &&
    followUp.recurrenceLimit !== null &&
    followUp.recurrenceCount >= followUp.recurrenceLimit
  ) {
    return true;
  }

  // Terminal status termination
  if (followUp.terminationCondition === "terminal_status") {
    if (followUp.inquiryId) {
      const [inquiry] = await tx
        .select({ status: inquiries.status })
        .from(inquiries)
        .where(
          and(eq(inquiries.id, followUp.inquiryId), eq(inquiries.businessId, businessId)),
        )
        .limit(1);

      if (inquiry && isTerminalInquiryStatus(inquiry.status)) return true;
    }

    if (followUp.quoteId) {
      const [quote] = await tx
        .select({ status: quotes.status })
        .from(quotes)
        .where(
          and(eq(quotes.id, followUp.quoteId), eq(quotes.businessId, businessId)),
        )
        .limit(1);

      if (quote && isTerminalQuoteStatus(quote.status)) return true;
    }
  }

  return false;
}

export class FollowUpCreateValidationError extends Error {
  field: "sendMode" | "terminationCondition" | "assignedToUserId";

  constructor(message: string, field: FollowUpCreateValidationError["field"] = "sendMode") {
    super(message);
    this.name = "FollowUpCreateValidationError";
    this.field = field;
  }
}

/** Plan of the owning business, read inside the mutation so the check cannot be skipped. */
async function getPlanTier(
  tx: FollowUpTransaction,
  businessId: string,
): Promise<PlanTier> {
  const [subscription] = await tx
    .select({
      status: businessSubscriptions.status,
      plan: businessSubscriptions.plan,
      billingProvider: businessSubscriptions.billingProvider,
      currentPeriodEnd: businessSubscriptions.currentPeriodEnd,
      trialEndsAt: businessSubscriptions.trialEndsAt,
    })
    .from(businessSubscriptions)
    .where(eq(businessSubscriptions.businessId, businessId))
    .limit(1);

  return resolveEffectivePlanFromSubscriptionFields(subscription);
}

/**
 * Unattended sends are a paid capability. The check lives in the mutation —
 * not only in the UI — so a crafted request cannot put a business on an
 * "automated" follow-up it never paid for.
 */
export async function assertAutomaticSendAllowed(
  tx: FollowUpTransaction,
  businessId: string,
  sendMode: string | null | undefined,
) {
  if (sendMode !== "automatic") {
    return;
  }

  const plan = await getPlanTier(tx, businessId);

  if (!hasFeatureAccess(plan, "autoFollowUps")) {
    throw new FollowUpCreateValidationError(
      "Automatic follow-ups are available on the Pro plan and above.",
      "sendMode",
    );
  }
}

/** The assignee must be a member of the business that owns the follow-up. */
export async function assertAssigneeIsBusinessMember(
  tx: FollowUpTransaction,
  businessId: string,
  assignedToUserId: string | null | undefined,
) {
  if (!assignedToUserId) {
    return;
  }

  const [member] = await tx
    .select({ id: businessMembers.id })
    .from(businessMembers)
    .where(
      and(
        eq(businessMembers.businessId, businessId),
        eq(businessMembers.userId, assignedToUserId),
      ),
    )
    .limit(1);

  if (!member) {
    throw new FollowUpCreateValidationError(
      "That person is not a member of this business.",
      "assignedToUserId",
    );
  }
}

export type UpdateFollowUpRecordInput = {
  businessId: string;
  followUpId: string;
  actorUserId: string;
};
