/**
 * Quote acceptance side-effects: inquiry won transition, sales follow-up skipping, acceptance hook, and accepted-quote completion.
 *
 * Extracted from `mutations-response.ts`.
 */
import "server-only";

import { and, eq, inArray, isNull } from "drizzle-orm";

import { writeAuditLog } from "@/features/audit/mutations";
import { db } from "@/lib/db/client";
import {
  followUps,
  inquiries,
  quotes,
  businesses,
  } from "@/lib/db/schema";

import { insertQuoteActivity } from "./mutations-shared";

export async function maybeMoveInquiryToWon(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  businessId: string,
  inquiryId: string | null,
  now: Date,
) {
  if (!inquiryId) {
    return false;
  }

  const [updatedInquiry] = await tx
    .update(inquiries)
    .set({
      status: "won",
      updatedAt: now,
    })
    .where(
      and(
        eq(inquiries.id, inquiryId),
        eq(inquiries.businessId, businessId),
        inArray(inquiries.status, ["new", "quoted", "waiting"]),
        isNull(inquiries.archivedAt),
      ),
    )
    .returning({ id: inquiries.id });

  return Boolean(updatedInquiry);
}

/**
 * Mirror of the won transition for customer declines: a declined quote
 * closes its linked inquiry as lost (from new/quoted/waiting only, never
 * overwriting a terminal or archived state), so the pipeline does not
 * keep reporting the inquiry as merely "Quoted".
 */
export async function maybeMoveInquiryToLost(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  businessId: string,
  inquiryId: string | null,
  now: Date,
) {
  if (!inquiryId) {
    return false;
  }

  const [updatedInquiry] = await tx
    .update(inquiries)
    .set({
      status: "lost",
      updatedAt: now,
    })
    .where(
      and(
        eq(inquiries.id, inquiryId),
        eq(inquiries.businessId, businessId),
        inArray(inquiries.status, ["new", "quoted", "waiting"]),
        isNull(inquiries.archivedAt),
      ),
    )
    .returning({ id: inquiries.id });

  return Boolean(updatedInquiry);
}

async function maybeSkipSalesFollowUps(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  businessId: string,
  quoteId: string,
  now: Date,
) {
  const pendingSalesFollowUps = await tx
    .select({ id: followUps.id, title: followUps.title })
    .from(followUps)
    .where(
      and(
        eq(followUps.businessId, businessId),
        eq(followUps.quoteId, quoteId),
        eq(followUps.status, "pending"),
        eq(followUps.category, "sales"),
      ),
    );

  if (!pendingSalesFollowUps.length) {
    return 0;
  }

  await tx
    .update(followUps)
    .set({
      status: "skipped",
      skippedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(followUps.businessId, businessId),
        eq(followUps.quoteId, quoteId),
        eq(followUps.status, "pending"),
        eq(followUps.category, "sales"),
      ),
    );

  return pendingSalesFollowUps.length;
}

export async function onQuoteAccepted(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  businessId: string,
  quoteId: string,
  inquiryId: string | null,
  quoteNumber: string,
  now: Date,
) {
  const skippedCount = await maybeSkipSalesFollowUps(
    tx,
    businessId,
    quoteId,
    now,
  );

  // Commercial schedule acceptance snapshot (P5): the editable schedule
  // becomes immutable truth with re-verified cents. Throws on incoherence —
  // acceptance must never snapshot a broken schedule.
  const [acceptedQuote] = await tx
    .select({ totalInCents: quotes.totalInCents })
    .from(quotes)
    .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)))
    .limit(1);

  if (acceptedQuote) {
    const { acceptScheduleForQuote } = await import("@/features/payment-schedules/mutations");
    await acceptScheduleForQuote(tx, {
      businessId,
      quoteId,
      quoteTotalCents: acceptedQuote.totalInCents,
      now,
    });
  }

  if (skippedCount > 0) {
    await insertQuoteActivity(tx, {
      businessId,
      inquiryId,
      quoteId,
      type: "follow_up.auto_skipped_on_acceptance",
      summary: `${skippedCount} sales follow-up${skippedCount > 1 ? "s" : ""} skipped after customer accepted.`,
      metadata: { quoteNumber, skippedCount },
      now,
    });
  }
}

type CompleteAcceptedQuoteForBusinessInput = {
  businessId: string;
  quoteId: string;
  actorUserId: string;
};

export async function completeAcceptedQuoteForBusiness({
  businessId,
  quoteId,
  actorUserId,
}: CompleteAcceptedQuoteForBusinessInput) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existingQuote] = await tx
      .select({
        id: quotes.id,
        inquiryId: quotes.inquiryId,
        quoteNumber: quotes.quoteNumber,
        status: quotes.status,
        deletedAt: quotes.deletedAt,
        businessId: businesses.id,
        title: quotes.title,
        customerName: quotes.customerName,
        totalInCents: quotes.totalInCents,
        currency: quotes.currency,
        completedAt: quotes.completedAt,
        canceledAt: quotes.canceledAt,
      })
      .from(quotes)
      .innerJoin(businesses, eq(quotes.businessId, businesses.id))
      .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)))
      .limit(1);

    if (!existingQuote || existingQuote.deletedAt) {
      return null;
    }

    if (existingQuote.status !== "accepted") {
      return {
        updated: false,
        locked: true,
        reason: "not_accepted",
        quoteNumber: existingQuote.quoteNumber,
      } as const;
    }

    if (existingQuote.canceledAt) {
      return {
        updated: false,
        locked: true,
        reason: "already_canceled",
        quoteNumber: existingQuote.quoteNumber,
      } as const;
    }

    if (existingQuote.completedAt) {
      return {
        updated: false,
        locked: false,
        reason: "already_completed",
        quoteNumber: existingQuote.quoteNumber,
      } as const;
    }

    await tx
      .update(quotes)
      .set({
        completedAt: now,
        completedBy: actorUserId,
        updatedAt: now,
      })
      .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)));

    /* Complete pending post-win follow-ups. */
    await tx
      .update(followUps)
      .set({
        status: "completed",
        completedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(followUps.businessId, businessId),
          eq(followUps.quoteId, quoteId),
          eq(followUps.status, "pending"),
          eq(followUps.category, "post_win"),
        ),
      );

    await insertQuoteActivity(tx, {
      businessId,
      inquiryId: existingQuote.inquiryId,
      quoteId,
      actorUserId,
      type: "quote.work_completed",
      summary: `Work completed for quote ${existingQuote.quoteNumber}.`,
      metadata: {
        quoteNumber: existingQuote.quoteNumber,
      },
      now,
    });

    await writeAuditLog(tx, {
      businessId: existingQuote.businessId,
      actorUserId,
      entityType: "quote",
      entityId: quoteId,
      action: "quote.work_completed",
      metadata: {
        quoteNumber: existingQuote.quoteNumber,
        title: existingQuote.title,
        customerName: existingQuote.customerName,
      },
      createdAt: now,
    });

    return {
      updated: true,
      locked: false,
      inquiryId: existingQuote.inquiryId,
      quoteNumber: existingQuote.quoteNumber,
    };
  });
}
