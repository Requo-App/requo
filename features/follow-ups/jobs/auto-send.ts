import "server-only";

import { and, eq, gt, isNull, lt, lte, or, sql } from "drizzle-orm";

import {
  buildFollowUpSuggestedMessage,
  getFollowUpCategory,
  getNextRecurrenceDueDate,
} from "@/features/follow-ups/utils";
import { spawnNextRecurrence } from "@/features/follow-ups/mutations";
import type {
  FollowUpChannel,
  FollowUpRecurrence,
  FollowUpSendMode,
  FollowUpTerminationCondition,
} from "@/features/follow-ups/types";
import { getPublicQuoteUrl } from "@/features/quotes/utils";
import { resolveEffectivePlanFromSubscriptionFields } from "@/lib/billing/subscription-service";
import { db } from "@/lib/db/client";
import {
  activityLogs,
  businesses,
  businessSubscriptions,
  followUps,
  inquiries,
  quotes,
} from "@/lib/db/schema";
import { env, isFollowUpAutoSendEmailEnabled } from "@/lib/env";
import { newEntityId } from "@/lib/ids";
import { hasFeatureAccess } from "@/lib/plans/entitlements";
import type { PlanTier } from "@/lib/plans/plans";
import {
  getAutoFollowUpSendCountsForUpdate,
  lockAutoFollowUpAllowance,
} from "@/lib/plans/usage";
import { getUsageLimit } from "@/lib/plans/usage-limits";
import {
  getRecipientKey,
  sendFollowUpAutoSendEmail,
  sendQuoteAutoFollowUpEmail,
} from "@/lib/email/transactional";

export type FollowUpAutoSendSummary = {
  processed: number;
  sent: number;
  skipped: number;
  limitReached: boolean;
  nextCursor: string | null;
};

export type FollowUpAutoSendOptions = {
  cursor?: string | null;
  limit?: number;
};

const BATCH_SIZE = 100;
const MAX_BATCHES = 10;

export async function processAutomaticFollowUpSends(
  options: FollowUpAutoSendOptions = {},
): Promise<FollowUpAutoSendSummary> {
  // Low-email deployments disable unattended customer sends via configuration
  // instead of deleting the feature. Manual reminders are unaffected.
  if (!isFollowUpAutoSendEmailEnabled) {
    return {
      processed: 0,
      sent: 0,
      skipped: 0,
      limitReached: false,
      nextCursor: null,
    };
  }

  const now = new Date();
  const maxRows = options.limit ?? BATCH_SIZE * MAX_BATCHES;
  let processed = 0;
  let sent = 0;
  let skipped = 0;
  let limitReached = false;
  let lastProcessedId: string | null = options.cursor ?? null;
  let rowsSeen = 0;
  let exhausted = false;

  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const remainingRows = maxRows - rowsSeen;

    if (remainingRows <= 0) {
      break;
    }

    const pageLimit = Math.min(BATCH_SIZE, remainingRows);

    const conditions = [
      eq(followUps.status, "pending"),
      eq(followUps.sendMode, "automatic"),
      eq(followUps.channel, "email"),
      isNull(followUps.deletedAt),
      lte(followUps.dueAt, now),
      // Exclude recurrences spawned during this run, regardless of ID order.
      lt(followUps.createdAt, now),
      // Respect snooze: skip if snoozedUntil is in the future
      or(isNull(followUps.snoozedUntil), lte(followUps.snoozedUntil, now))!,
    ];

    if (lastProcessedId) {
      conditions.push(gt(followUps.id, lastProcessedId));
    }

    const dueFollowUps = await db
      .select({
        followUpId: followUps.id,
        followUpTitle: followUps.title,
        followUpReason: followUps.reason,
        category: followUps.category,
        assignedToUserId: followUps.assignedToUserId,
        channel: followUps.channel,
        sendMode: followUps.sendMode,
        recurrence: followUps.recurrence,
        recurrenceCount: followUps.recurrenceCount,
        recurrenceLimit: followUps.recurrenceLimit,
        terminationCondition: followUps.terminationCondition,
        dueAt: followUps.dueAt,
        businessId: followUps.businessId,
        businessName: businesses.name,
        businessSubscriptionStatus: businessSubscriptions.status,
        businessSubscriptionPlan: businessSubscriptions.plan,
        businessSubscriptionBillingProvider:
          businessSubscriptions.billingProvider,
        businessSubscriptionCurrentPeriodEnd:
          businessSubscriptions.currentPeriodEnd,
        businessSubscriptionTrialEndsAt: businessSubscriptions.trialEndsAt,
        businessContactEmail: businesses.contactEmail,
        businessTimezone: businesses.timezone,
        defaultEmailSignature: businesses.defaultEmailSignature,
        quoteFollowUpTemplate: businesses.quoteFollowUpTemplate,
        inquiryId: followUps.inquiryId,
        quoteId: followUps.quoteId,
        inquiryCustomerName: inquiries.customerName,
        inquiryCustomerEmail: inquiries.customerEmail,
        quoteCustomerName: quotes.customerName,
        quoteCustomerEmail: quotes.customerEmail,
        quoteNumber: quotes.quoteNumber,
        quoteTitle: quotes.title,
        quotePublicToken: quotes.publicToken,
        quoteViewedAt: quotes.publicViewedAt,
      })
      .from(followUps)
      .innerJoin(businesses, eq(followUps.businessId, businesses.id))
      .leftJoin(
        businessSubscriptions,
        eq(businessSubscriptions.businessId, businesses.id),
      )
      .leftJoin(inquiries, eq(followUps.inquiryId, inquiries.id))
      .leftJoin(quotes, eq(followUps.quoteId, quotes.id))
      .where(and(...conditions))
      .orderBy(followUps.id)
      .limit(pageLimit);

    if (dueFollowUps.length === 0) {
      exhausted = true;
      break;
    }

    for (const row of dueFollowUps) {
      rowsSeen++;
      lastProcessedId = row.followUpId;
      const customerEmail = row.quoteCustomerEmail ?? row.inquiryCustomerEmail;

      // Creation guards this, but skip defensively so a stale row never blocks the batch.
      if (!customerEmail) {
        skipped++;
        continue;
      }

      const customerName = row.quoteCustomerName ?? row.inquiryCustomerName ?? "there";
      const isQuoteFollowUp = Boolean(row.quoteId);
      // Resolve from the subscription row, not `businesses.plan`, so a trial
      // that has ended stops sending before the daily expiry cron runs.
      const plan = resolveEffectivePlanFromSubscriptionFields({
        status: row.businessSubscriptionStatus,
        plan: row.businessSubscriptionPlan,
        billingProvider: row.businessSubscriptionBillingProvider,
        currentPeriodEnd: row.businessSubscriptionCurrentPeriodEnd,
        trialEndsAt: row.businessSubscriptionTrialEndsAt,
      });

      // Unattended sends are a paid capability. A business that downgraded
      // keeps `sendMode = automatic` on the row but must stop sending, so the
      // entitlement is re-checked at send time rather than only at create time.
      if (!hasFeatureAccess(plan, "autoFollowUps")) {
        skipped++;
        continue;
      }

      const message = buildFollowUpSuggestedMessage({
        kind: isQuoteFollowUp ? "quote" : "inquiry",
        businessName: row.businessName,
        customerName,
        quoteUrl: null,
        quoteViewedAt: row.quoteViewedAt,
      });
      const subject = isQuoteFollowUp
        ? `Following up: ${row.quoteNumber ? `Quote ${row.quoteNumber}` : (row.quoteTitle ?? "your quote")}`
        : `Following up from ${row.businessName}`;

      let outcome: "sent" | "already_sent" | "skipped";

      try {
        // Serialize the shared allowance per business, re-check the row under
        // lock, and commit the durable charge with the send. State advance
        // happens in a separate transaction so a failed write cannot lose the
        // charge or trigger a second provider send on retry.
        outcome = await db.transaction(async (tx) => {
          await lockAutoFollowUpAllowance(tx, row.businessId);

          const [locked] = await tx
            .select({
              id: followUps.id,
              status: followUps.status,
              sendMode: followUps.sendMode,
              channel: followUps.channel,
              deletedAt: followUps.deletedAt,
              dueAt: followUps.dueAt,
              snoozedUntil: followUps.snoozedUntil,
              createdAt: followUps.createdAt,
            })
            .from(followUps)
            .where(
              and(
                eq(followUps.id, row.followUpId),
                eq(followUps.businessId, row.businessId),
              ),
            )
            .for("update", { skipLocked: true })
            .limit(1);

          if (!locked) {
            return "skipped" as const;
          }

          const [existingCharge] = await tx
            .select({ id: activityLogs.id })
            .from(activityLogs)
            .where(
              and(
                eq(activityLogs.businessId, row.businessId),
                eq(activityLogs.type, "follow_up.auto_sent"),
                sql`${activityLogs.metadata} ->> 'followUpId' = ${row.followUpId}`,
              ),
            )
            .limit(1);

          if (existingCharge) {
            // Delivered and charged before a state-update failure: recover the
            // row without sending or charging again.
            return "already_sent" as const;
          }

          if (
            locked.status !== "pending" ||
            locked.sendMode !== "automatic" ||
            locked.channel !== "email" ||
            locked.deletedAt !== null ||
            locked.dueAt > now ||
            locked.createdAt >= now ||
            (locked.snoozedUntil !== null && locked.snoozedUntil > now)
          ) {
            return "skipped" as const;
          }

          const [lockedSubscription] = await tx
            .select({
              status: businessSubscriptions.status,
              plan: businessSubscriptions.plan,
              billingProvider: businessSubscriptions.billingProvider,
              currentPeriodEnd: businessSubscriptions.currentPeriodEnd,
              trialEndsAt: businessSubscriptions.trialEndsAt,
            })
            .from(businessSubscriptions)
            .where(eq(businessSubscriptions.businessId, row.businessId))
            .limit(1);
          const lockedPlan =
            resolveEffectivePlanFromSubscriptionFields(lockedSubscription);

          if (!hasFeatureAccess(lockedPlan, "autoFollowUps")) {
            return "skipped" as const;
          }

          const dailyLimit = getUsageLimit(
            lockedPlan,
            "autoFollowUpEmailsPerDay",
          );
          const monthlyLimit = getUsageLimit(
            lockedPlan,
            "autoFollowUpEmailsPerMonth",
          );
          const counts = await getAutoFollowUpSendCountsForUpdate(
            tx,
            row.businessId,
            now,
          );

          if (
            (dailyLimit !== null && counts.daily >= dailyLimit) ||
            (monthlyLimit !== null && counts.monthly >= monthlyLimit)
          ) {
            return "skipped" as const;
          }

          const delivered = await sendFollowUpAutoSend(row, {
            customerEmail,
            customerName,
            message,
            subject,
            plan: lockedPlan,
          });

          if (!delivered) {
            // Nothing reached the customer. Leave the follow-up pending so it
            // is retried, and do not charge the business's allowance.
            return "skipped" as const;
          }

          await tx.insert(activityLogs).values({
            id: newEntityId(),
            businessId: row.businessId,
            inquiryId: row.inquiryId,
            quoteId: row.quoteId,
            actorUserId: null,
            type: "follow_up.auto_sent",
            summary: `Follow-up automatically sent to ${customerEmail}.`,
            metadata: {
              followUpId: row.followUpId,
              title: row.followUpTitle,
              to: customerEmail,
            },
            createdAt: now,
            updatedAt: now,
          });

          return "sent" as const;
        });
      } catch (error) {
        console.error(
          `[follow-up-auto-send] Failed to process follow-up ${row.followUpId}`,
          error,
        );
        continue;
      }

      if (outcome === "skipped") {
        skipped++;
        continue;
      }

      if (outcome === "sent") {
        sent++;
      }
      processed++;

      try {
        // Idempotent state advance: only a still-pending, non-deleted row can
        // complete and spawn its recurrence, so a retry never spawns twice.
        await db.transaction(async (tx) => {
          const [locked] = await tx
            .select({
              id: followUps.id,
              status: followUps.status,
              deletedAt: followUps.deletedAt,
            })
            .from(followUps)
            .where(eq(followUps.id, row.followUpId))
            .for("update")
            .limit(1);

          if (!locked || locked.status !== "pending" || locked.deletedAt !== null) {
            return;
          }

          await tx
            .update(followUps)
            .set({
              status: "completed",
              completedAt: now,
              completionNote: "Sent automatically.",
              snoozedUntil: null,
              updatedAt: now,
            })
            .where(
              and(
                eq(followUps.id, row.followUpId),
                eq(followUps.status, "pending"),
              ),
            );

          // A repeating automatic follow-up must keep repeating: the next
          // occurrence inherits the send mode and the recurrence, exactly as
          // it does when the owner completes the row by hand.
          // Skip missed occurrences so an overdue series resumes with the
          // first future slot. The spawn helper advances the parent once more.
          let recurrenceDueAt = row.dueAt;

          if (row.recurrence !== "none") {
            let nextDueAt = getNextRecurrenceDueDate(
              recurrenceDueAt,
              row.recurrence,
              row.businessTimezone,
            );

            while (nextDueAt <= now) {
              recurrenceDueAt = nextDueAt;
              nextDueAt = getNextRecurrenceDueDate(
                recurrenceDueAt,
                row.recurrence,
                row.businessTimezone,
              );
            }
          }

          await spawnNextRecurrence(tx, {
            businessId: row.businessId,
            actorUserId: null,
            parent: {
              inquiryId: row.inquiryId,
              quoteId: row.quoteId,
              title: row.followUpTitle,
              reason: row.followUpReason,
              category: getFollowUpCategory(row.category),
              channel: row.channel,
              assignedToUserId: row.assignedToUserId,
              dueAt: recurrenceDueAt,
              sendMode: row.sendMode,
              recurrence: row.recurrence,
              recurrenceCount: row.recurrenceCount,
              recurrenceLimit: row.recurrenceLimit,
              terminationCondition: row.terminationCondition,
            },
            parentFollowUpId: row.followUpId,
            now,
            timezone: row.businessTimezone,
          });
        });
      } catch (error) {
        console.error(
          `[follow-up-auto-send] Failed to finalize follow-up ${row.followUpId}`,
          error,
        );
      }
    }

    if (dueFollowUps.length < pageLimit) {
      exhausted = true;
      break;
    }

    if (batch === MAX_BATCHES - 1) {
      limitReached = true;
      console.warn(
        `[follow-up-auto-send] Reached max batch limit (${MAX_BATCHES * BATCH_SIZE} items). Some follow-ups may be processed in the next run.`,
      );
    }
  }

  return {
    processed,
    sent,
    skipped,
    limitReached,
    nextCursor: exhausted ? null : lastProcessedId,
  };
}

type AutoSendRow = {
  followUpId: string;
  followUpTitle: string;
  followUpReason: string;
  category: string;
  assignedToUserId: string | null;
  channel: FollowUpChannel;
  sendMode: FollowUpSendMode;
  recurrence: FollowUpRecurrence;
  recurrenceCount: number;
  recurrenceLimit: number | null;
  terminationCondition: FollowUpTerminationCondition | null;
  dueAt: Date;
  businessId: string;
  businessName: string;
  businessContactEmail: string | null;
  businessTimezone: string;
  defaultEmailSignature: string | null;
  quoteFollowUpTemplate: unknown;
  inquiryId: string | null;
  quoteId: string | null;
  quoteNumber: string | null;
  quoteTitle: string | null;
  quotePublicToken: string | null;
};

/**
 * Send the follow-up email.
 *
 * A quote follow-up with a public URL uses the quote follow-up template, so
 * the business template, the signature and the quote link all apply. Anything
 * else falls back to the branded follow-up layout, and inquiry follow-ups are
 * recorded as `inquiry` emails instead of polluting the quote email metrics.
 */
async function sendFollowUpAutoSend(
  row: AutoSendRow,
  {
    customerEmail,
    customerName,
    message,
    subject,
    plan,
  }: {
    customerEmail: string;
    customerName: string;
    message: string;
    subject: string;
    plan: PlanTier;
  },
): Promise<boolean> {
  const replyToEmail = row.businessContactEmail ?? undefined;

  if (row.quoteId && row.quotePublicToken) {
    const publicQuoteUrl = new URL(
      getPublicQuoteUrl(row.quotePublicToken),
      env.BETTER_AUTH_URL,
    ).toString();

    return sendQuoteAutoFollowUpEmail({
      quoteId: row.quoteId,
      businessName: row.businessName,
      customerName,
      customerEmail,
      quoteNumber: row.quoteNumber ?? row.quoteTitle ?? "your quote",
      title: row.quoteTitle ?? row.followUpTitle,
      publicQuoteUrl,
      // The template copy must be truthful: a recurring follow-up is not
      // always the first attempt.
      attemptNumber: (row.recurrenceCount ?? 0) + 1,
      emailSignature: row.defaultEmailSignature,
      templateOverrides: hasFeatureAccess(plan, "emailTemplates")
        ? (row.quoteFollowUpTemplate as Parameters<
            typeof sendQuoteAutoFollowUpEmail
          >[0]["templateOverrides"])
        : null,
      replyToEmail,
      businessId: row.businessId,
      // Scoped to the follow-up, not the quote: two automatic follow-ups on
      // the same quote must both reach the customer.
      idempotencyKey: `follow-up-auto-send:${row.followUpId}:${getRecipientKey(customerEmail)}`,
    });
  }

  return sendFollowUpAutoSendEmail({
    followUpId: row.followUpId,
    businessId: row.businessId,
    businessName: row.businessName,
    customerEmail,
    customerName,
    message,
    subject,
    emailSignature: row.defaultEmailSignature,
    replyToEmail,
    emailType: row.quoteId ? "quote" : "inquiry",
  });
}
