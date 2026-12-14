/**
 * Follow-up creation: validates links/plan/assignee inside the transaction
 * and inserts the pending follow-up with its activity log.
 */
import "server-only";

import { and, eq, isNull } from "drizzle-orm";

import type {
  FollowUpCreateInput,
} from "@/features/follow-ups/schemas";
import type {
  FollowUpStatus,
} from "@/features/follow-ups/types";
import {
  createActivityId,
  createFollowUpId,
  formatFollowUpDate,
  parseFollowUpDueDateInput,
} from "@/features/follow-ups/utils";
import { db } from "@/lib/db/client";
import {
  activityLogs,
  followUps,
  inquiries,
  quotes,
} from "@/lib/db/schema";

import {
  assertAssigneeIsBusinessMember,
  assertAutomaticSendAllowed,
  FollowUpCreateValidationError,
} from "./mutations-shared";
type CreateFollowUpForBusinessInput = {
  businessId: string;
  inquiryId?: string | null;
  quoteId?: string | null;
  actorUserId: string;
  assignedToUserId?: string | null;
  followUp: Omit<FollowUpCreateInput, "recurrence" | "recurrenceLimit" | "category" | "sendMode" | "terminationCondition"> & {
    recurrence?: FollowUpCreateInput["recurrence"];
    recurrenceLimit?: FollowUpCreateInput["recurrenceLimit"];
    category?: FollowUpCreateInput["category"];
    sendMode?: FollowUpCreateInput["sendMode"];
    terminationCondition?: FollowUpCreateInput["terminationCondition"];
  };
  /** Business timezone for anchoring due date. */
  timezone?: string;
};

type FollowUpMutationResult = {
  followUpId: string;
  inquiryId: string | null;
  quoteId: string | null;
  status: FollowUpStatus;
};

function getFollowUpActionMetadata(input: {
  followUpId: string;
  title: string;
  reason: string;
  channel: string;
  sendMode?: string;
  dueAt: Date;
}) {
  return {
    followUpId: input.followUpId,
    title: input.title,
    reason: input.reason,
    channel: input.channel,
    ...(input.sendMode ? { sendMode: input.sendMode } : {}),
    dueAt: input.dueAt.toISOString(),
  };
}

export async function createFollowUpForBusiness({
  businessId,
  inquiryId,
  quoteId,
  actorUserId,
  assignedToUserId,
  followUp,
  timezone,
}: CreateFollowUpForBusinessInput): Promise<FollowUpMutationResult | null> {
  if (!inquiryId && !quoteId) {
    return null;
  }

  const now = new Date();
  const followUpId = createFollowUpId();
  const dueAt = parseFollowUpDueDateInput(followUp.dueDate, timezone);

  return db.transaction(async (tx) => {
    let resolvedInquiryId = inquiryId ?? null;
    const resolvedQuoteId = quoteId ?? null;

    await assertAutomaticSendAllowed(tx, businessId, followUp.sendMode);
    await assertAssigneeIsBusinessMember(
      tx,
      businessId,
      assignedToUserId ?? actorUserId,
    );

    if (resolvedInquiryId) {
      const [inquiry] = await tx
        .select({ id: inquiries.id, customerEmail: inquiries.customerEmail })
        .from(inquiries)
        .where(
          and(
            eq(inquiries.id, resolvedInquiryId),
            eq(inquiries.businessId, businessId),
          ),
        )
        .limit(1);

      if (!inquiry) {
        return null;
      }

      if (followUp.sendMode === "automatic" && !inquiry.customerEmail) {
        throw new FollowUpCreateValidationError(
          "Automatic follow-ups need a customer email on the linked inquiry.",
        );
      }
    }

    if (resolvedQuoteId) {
      const [quote] = await tx
        .select({
          id: quotes.id,
          inquiryId: quotes.inquiryId,
          customerEmail: quotes.customerEmail,
        })
        .from(quotes)
        .where(
          and(
            eq(quotes.id, resolvedQuoteId),
            eq(quotes.businessId, businessId),
            isNull(quotes.deletedAt),
          ),
        )
        .limit(1);

      if (!quote) {
        return null;
      }

      if (followUp.sendMode === "automatic" && !quote.customerEmail) {
        throw new FollowUpCreateValidationError(
          "Automatic follow-ups need a customer email on the linked quote.",
        );
      }

      if (resolvedInquiryId && quote.inquiryId && quote.inquiryId !== resolvedInquiryId) {
        return null;
      }

      resolvedInquiryId = resolvedInquiryId ?? quote.inquiryId;
    }

    await tx.insert(followUps).values({
      id: followUpId,
      businessId,
      inquiryId: resolvedInquiryId,
      quoteId: resolvedQuoteId,
      assignedToUserId: assignedToUserId ?? actorUserId,
      title: followUp.title,
      reason: followUp.reason,
      channel: followUp.channel,
      category: followUp.category ?? "sales",
      sendMode: followUp.sendMode ?? "manual",
      recurrence: followUp.recurrence ?? "none",
      recurrenceLimit: followUp.recurrenceLimit ?? null,
      terminationCondition: followUp.terminationCondition ?? null,
      recurrenceCount: 0,
      dueAt,
      status: "pending",
      createdByUserId: actorUserId,
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(activityLogs).values({
      id: createActivityId(),
      businessId,
      inquiryId: resolvedInquiryId,
      quoteId: resolvedQuoteId,
      actorUserId,
      type: "follow_up.created",
      summary: `Follow-up created for ${formatFollowUpDate(dueAt, timezone)}.`,
      metadata: getFollowUpActionMetadata({
        followUpId,
        title: followUp.title,
        reason: followUp.reason,
        channel: followUp.channel,
        sendMode: followUp.sendMode ?? "manual",
        dueAt,
      }),
      createdAt: now,
      updatedAt: now,
    });

    return {
      followUpId,
      inquiryId: resolvedInquiryId,
      quoteId: resolvedQuoteId,
      status: "pending",
    };
  });
}
