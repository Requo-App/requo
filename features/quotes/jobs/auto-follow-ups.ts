import "server-only";

import { and, eq, gt, isNull, lt, sql } from "drizzle-orm";

import { getPublicQuoteUrl } from "@/features/quotes/utils";
import { getLocalDateString } from "@/features/follow-ups/utils";
import { resolveEffectivePlanFromSubscriptionFields } from "@/lib/billing/subscription-service";
import { db } from "@/lib/db/client";
import {
  activityLogs,
  businesses,
  businessSubscriptions,
  quotes,
} from "@/lib/db/schema";
import { env, isQuoteAutoFollowUpEmailEnabled } from "@/lib/env";
import { hasFeatureAccess } from "@/lib/plans/entitlements";
import type { PlanTier } from "@/lib/plans/plans";
import {
  getAutoFollowUpSendCountsForUpdate,
  lockAutoFollowUpAllowance,
} from "@/lib/plans/usage";
import { getUsageLimit } from "@/lib/plans/usage-limits";
import { sendQuoteAutoFollowUpEmail } from "@/lib/email/transactional";
import { newEntityId } from "@/lib/ids";

export type AutoFollowUpsSummary = {
  processed: number;
  sent: number;
  skipped: number;
  errors: number;
  nextCursor: string | null;
};

export type QuoteAutoFollowUpsOptions = {
  cursor?: string | null;
  limit?: number;
};

export async function processQuoteAutoFollowUps(
  options: QuoteAutoFollowUpsOptions = {},
): Promise<AutoFollowUpsSummary> {
  // Low-email deployments disable unattended auto-follow-up sends via
  // configuration instead of deleting the feature. Per-quote
  // autoFollowUpEnabled still controls non-low-email deployments.
  if (!isQuoteAutoFollowUpEmailEnabled) {
    return { processed: 0, sent: 0, skipped: 0, errors: 0, nextCursor: null };
  }

  const now = new Date();
  const maxSends = options.limit ?? Number.POSITIVE_INFINITY;
  let sent = 0;
  let processed = 0;
  let skipped = 0;
  let errors = 0;
  let lastSeenId: string | null = null;
  let reachedSendCap = false;

  const eligibleQuotes = await db
    .select({
      quoteId: quotes.id,
      businessId: quotes.businessId,
      businessName: businesses.name,
      businessSubscriptionStatus: businessSubscriptions.status,
      businessSubscriptionPlan: businessSubscriptions.plan,
      businessSubscriptionBillingProvider:
        businessSubscriptions.billingProvider,
      businessSubscriptionCurrentPeriodEnd:
        businessSubscriptions.currentPeriodEnd,
      businessSubscriptionTrialEndsAt: businessSubscriptions.trialEndsAt,
      businessContactEmail: businesses.contactEmail,
      defaultEmailSignature: businesses.defaultEmailSignature,
      quoteFollowUpTemplate: businesses.quoteFollowUpTemplate,
      quoteNumber: quotes.quoteNumber,
      title: quotes.title,
      customerName: quotes.customerName,
      customerEmail: quotes.customerEmail,
      publicToken: quotes.publicToken,
      sentAt: quotes.sentAt,
      autoFollowUpDelayDays: quotes.autoFollowUpDelayDays,
      autoFollowUpMaxAttempts: quotes.autoFollowUpMaxAttempts,
      autoFollowUpAttempts: quotes.autoFollowUpAttempts,
      autoFollowUpLastSentAt: quotes.autoFollowUpLastSentAt,
      validUntil: quotes.validUntil,
      timezone: businesses.timezone,
    })
    .from(quotes)
    .innerJoin(businesses, eq(quotes.businessId, businesses.id))
    .leftJoin(
      businessSubscriptions,
      eq(businessSubscriptions.businessId, businesses.id),
    )
    .where(
      and(
        eq(quotes.status, "sent"),
        // Exclude expired quotes before they can consume the candidate limit.
        sql`${quotes.validUntil} >= (${now.toISOString()}::timestamptz AT TIME ZONE ${businesses.timezone})::date`,
        eq(quotes.autoFollowUpEnabled, true),
        isNull(quotes.autoFollowUpStoppedAt),
        isNull(quotes.publicViewedAt),
        isNull(quotes.customerRespondedAt),
        isNull(quotes.deletedAt),
        sql`${quotes.autoFollowUpAttempts} < ${quotes.autoFollowUpMaxAttempts}`,
        ...(options.cursor ? [gt(quotes.id, options.cursor)] : []),
      ),
    )
    .orderBy(quotes.id)
    .limit(50);

  for (const row of eligibleQuotes) {
    lastSeenId = row.quoteId;
    const referenceDate = row.autoFollowUpLastSentAt ?? row.sentAt;

    if (!referenceDate) {
      continue;
    }

    // Never chase a quote the customer can no longer accept.
    if (row.validUntil < getLocalDateString(now, row.timezone)) {
      continue;
    }

    const nextSendAfter = new Date(
      referenceDate.getTime() + row.autoFollowUpDelayDays * 24 * 60 * 60 * 1000,
    );

    if (now < nextSendAfter) {
      continue;
    }

    if (!row.customerEmail || !row.publicToken) {
      continue;
    }

    const plan = resolveEffectivePlanFromSubscriptionFields({
      status: row.businessSubscriptionStatus,
      plan: row.businessSubscriptionPlan,
      billingProvider: row.businessSubscriptionBillingProvider,
      currentPeriodEnd: row.businessSubscriptionCurrentPeriodEnd,
      trialEndsAt: row.businessSubscriptionTrialEndsAt,
    });

    // A business that downgraded keeps `autoFollowUpEnabled` on the row but
    // must stop sending. Re-check the entitlement at send time, not just at
    // enable time, so a downgrade pauses the sequence instead of leaking sends.
    if (!hasFeatureAccess(plan, "autoFollowUps")) {
      skipped++;
      continue;
    }

    try {
      type LockedOutcome =
        | { kind: "sent" | "already_sent"; attemptNumber: number }
        | { kind: "skipped" };

      // Serialize the shared allowance per business and re-check the row
      // under lock, so a view/response/stop/attempt change racing this send
      // is observed before the email leaves. The charge commits with the
      // outbox send; the quote state advances in the next statement and can
      // be recovered on retry without a second charge or provider send.
      const outcome = await db.transaction(async (tx): Promise<LockedOutcome> => {
        await lockAutoFollowUpAllowance(tx, row.businessId);

        const [locked] = await tx
          .select({
            id: quotes.id,
            status: quotes.status,
            deletedAt: quotes.deletedAt,
            autoFollowUpEnabled: quotes.autoFollowUpEnabled,
            autoFollowUpStoppedAt: quotes.autoFollowUpStoppedAt,
            autoFollowUpAttempts: quotes.autoFollowUpAttempts,
            autoFollowUpMaxAttempts: quotes.autoFollowUpMaxAttempts,
            autoFollowUpLastSentAt: quotes.autoFollowUpLastSentAt,
            autoFollowUpDelayDays: quotes.autoFollowUpDelayDays,
            publicViewedAt: quotes.publicViewedAt,
            customerRespondedAt: quotes.customerRespondedAt,
            validUntil: quotes.validUntil,
            sentAt: quotes.sentAt,
            customerEmail: quotes.customerEmail,
            publicToken: quotes.publicToken,
            quoteNumber: quotes.quoteNumber,
            title: quotes.title,
          })
          .from(quotes)
          .where(
            and(
              eq(quotes.id, row.quoteId),
              eq(quotes.businessId, row.businessId),
            ),
          )
          .for("update")
          .limit(1);

        if (!locked) {
          return { kind: "skipped" };
        }

        const attemptNumber = locked.autoFollowUpAttempts + 1;

        const [existingCharge] = await tx
          .select({ id: activityLogs.id })
          .from(activityLogs)
          .where(
            and(
              eq(activityLogs.businessId, row.businessId),
              eq(activityLogs.quoteId, row.quoteId),
              eq(activityLogs.type, "quote.auto_follow_up_sent"),
              sql`${activityLogs.metadata} ->> 'attemptNumber' = ${String(attemptNumber)}`,
            ),
          )
          .limit(1);

        if (existingCharge) {
          // The email was delivered and charged before a state-update
          // failure. Skip the send/charge; the caller still advances state.
          return { kind: "already_sent", attemptNumber };
        }

        const lockedReferenceDate =
          locked.autoFollowUpLastSentAt ?? locked.sentAt;
        const lockedNextSendAfter = lockedReferenceDate
          ? new Date(
              lockedReferenceDate.getTime() +
                locked.autoFollowUpDelayDays * 24 * 60 * 60 * 1000,
            )
          : null;

        if (
          locked.status !== "sent" ||
          locked.deletedAt !== null ||
          !locked.autoFollowUpEnabled ||
          locked.autoFollowUpStoppedAt !== null ||
          locked.publicViewedAt !== null ||
          locked.customerRespondedAt !== null ||
          locked.autoFollowUpAttempts >= locked.autoFollowUpMaxAttempts ||
          locked.validUntil < getLocalDateString(now, row.timezone) ||
          !lockedReferenceDate ||
          !lockedNextSendAfter ||
          now < lockedNextSendAfter ||
          !locked.customerEmail ||
          !locked.publicToken
        ) {
          return { kind: "skipped" };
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
          return { kind: "skipped" };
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
          return { kind: "skipped" };
        }

        const publicQuoteUrl = new URL(
          getPublicQuoteUrl(locked.publicToken),
          env.BETTER_AUTH_URL,
        ).toString();

        const delivered = await sendQuoteAutoFollowUpEmail({
          quoteId: row.quoteId,
          businessName: row.businessName,
          customerName: row.customerName,
          customerEmail: locked.customerEmail,
          quoteNumber: locked.quoteNumber,
          title: locked.title,
          publicQuoteUrl,
          attemptNumber,
          emailSignature: row.defaultEmailSignature,
          templateOverrides: hasFeatureAccess(lockedPlan, "emailTemplates")
            ? (row.quoteFollowUpTemplate as Parameters<
                typeof sendQuoteAutoFollowUpEmail
              >[0]["templateOverrides"])
            : null,
          replyToEmail: row.businessContactEmail ?? undefined,
          businessId: row.businessId,
        });

        // Nothing reached the customer (the provider is not configured): leave
        // the sequence pending and do not advance the attempt counter, so it
        // resumes when the deployment can send again.
        if (!delivered) {
          return { kind: "skipped" };
        }

        await tx.insert(activityLogs).values({
          id: newEntityId(),
          businessId: row.businessId,
          quoteId: row.quoteId,
          type: "quote.auto_follow_up_sent",
          summary: `Auto follow-up ${attemptNumber} of ${locked.autoFollowUpMaxAttempts} sent to ${locked.customerEmail}.`,
          metadata: {
            attemptNumber,
            maxAttempts: locked.autoFollowUpMaxAttempts,
            delayDays: locked.autoFollowUpDelayDays,
          },
          createdAt: now,
          updatedAt: now,
        });

        return { kind: "sent", attemptNumber };
      });

      if (outcome.kind === "skipped") {
        skipped++;
        continue;
      }

      if (outcome.kind === "sent") {
        sent++;
      }
      processed++;

      try {
        // Idempotent state advance after the durable charge: a recovery retry
        // sees the charge and only advances the attempt counter here.
        await db
          .update(quotes)
          .set({
            autoFollowUpAttempts: outcome.attemptNumber,
            autoFollowUpLastSentAt: now,
            updatedAt: now,
          })
          .where(
            and(
              eq(quotes.id, row.quoteId),
              eq(quotes.businessId, row.businessId),
              lt(quotes.autoFollowUpAttempts, outcome.attemptNumber),
            ),
          );
      } catch (error) {
        console.error(
          `[auto-follow-ups] Failed to advance auto follow-up state for quote ${row.quoteId}`,
          error,
        );
        errors++;
      }
    } catch (error) {
      console.error(
        `[auto-follow-ups] Failed to send auto follow-up for quote ${row.quoteId}`,
        error,
      );
      errors++;
      processed++;
    }

    if (sent >= maxSends) {
      reachedSendCap = true;
      break;
    }
  }

  // A full page or a hit send cap means more work may be waiting; the next
  // step resumes after the last row examined, including skipped rows.
  const nextCursor =
    reachedSendCap || eligibleQuotes.length === 50 ? lastSeenId : null;

  return { processed, sent, skipped, errors, nextCursor };
}
