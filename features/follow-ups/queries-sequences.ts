/** Auto-follow-up sequences, summary counts, recent-record picker, and reassign members. */
import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  isNull,
  or,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import type {
  FollowUpActivityItem,
  FollowUpOverviewData,
  FollowUpSummaryCounts,
} from "@/features/follow-ups/types";
import {
  getBusinessFollowUpListCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { db } from "@/lib/db/client";
import {
  businesses,
  followUps,
  inquiries,
  quotes,
} from "@/lib/db/schema";

/**
 * Active automatic email sequences for a business, composed from
 * quotes.autoFollowUp* columns (no follow_ups row). Phase one of the unified
 * read model: callers combine this with manual follow_ups rows instead of a
 * risky immediate migration.
 */
export async function getActiveAutoFollowUpSequencesForBusiness(
  businessId: string,
): Promise<Extract<FollowUpActivityItem, { kind: "auto_sequence" }>[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessFollowUpListCacheTags(businessId));

  const rows = await db
    .select({
      quoteId: quotes.id,
      quoteNumber: quotes.quoteNumber,
      quoteTitle: quotes.title,
      customerName: quotes.customerName,
      customerEmail: quotes.customerEmail,
      status: quotes.status,
      totalInCents: quotes.totalInCents,
      currency: quotes.currency,
      sentAt: quotes.sentAt,
      viewedAt: quotes.publicViewedAt,
      respondedAt: quotes.customerRespondedAt,
      enabled: quotes.autoFollowUpEnabled,
      delayDays: quotes.autoFollowUpDelayDays,
      maxAttempts: quotes.autoFollowUpMaxAttempts,
      attempts: quotes.autoFollowUpAttempts,
      lastSentAt: quotes.autoFollowUpLastSentAt,
      stoppedAt: quotes.autoFollowUpStoppedAt,
      businessTimezone: businesses.timezone,
    })
    .from(quotes)
    .innerJoin(businesses, eq(quotes.businessId, businesses.id))
    .where(
      and(
        eq(quotes.businessId, businessId),
        eq(quotes.autoFollowUpEnabled, true),
        isNull(quotes.deletedAt),
        isNull(quotes.autoFollowUpStoppedAt),
        eq(quotes.status, "sent"),
      ),
    )
    .orderBy(asc(quotes.sentAt))
    .limit(50);

  return rows.map((row) => {
    const attempts = row.attempts ?? 0;
    const maxAttempts = row.maxAttempts ?? 0;
    const isComplete = attempts >= maxAttempts;
    const base = row.lastSentAt ?? row.sentAt;
    const nextSendAt =
      !isComplete && base && row.delayDays
        ? new Date(base.getTime() + row.delayDays * 24 * 60 * 60 * 1000)
        : null;

    return {
      kind: "auto_sequence" as const,
      quoteId: row.quoteId,
      quoteNumber: row.quoteNumber,
      quoteTitle: row.quoteTitle,
      customerName: row.customerName,
      customerEmail: row.customerEmail,
      businessTimezone: row.businessTimezone,
      sequence: {
        enabled: true,
        isActive: !isComplete,
        isPaused: false,
        isComplete,
        attempts,
        maxAttempts,
        delayDays: row.delayDays ?? 0,
        lastSentAt: row.lastSentAt,
        nextSendAt,
        stoppedAt: row.stoppedAt,
      },
      quoteContext: {
        status: row.status,
        totalInCents: row.totalInCents,
        currency: row.currency,
        sentAt: row.sentAt,
        viewedAt: row.viewedAt,
        respondedAt: row.respondedAt,
      },
    };
  });
}

/**
 * Compact outcome-oriented counts for the summary strip: attention now,
 * due today, waiting (upcoming + active sequences), and history depth.
 */
export async function getFollowUpSummaryCountsForBusiness(
  businessId: string,
  overview: FollowUpOverviewData,
): Promise<FollowUpSummaryCounts> {
  const [historyRows, sequences] = await Promise.all([
    db
      .select({ count: count() })
      .from(followUps)
      .where(
        and(
          eq(followUps.businessId, businessId),
          isNull(followUps.deletedAt),
          or(eq(followUps.status, "completed"), eq(followUps.status, "skipped"))!,
        ),
      ),
    getActiveAutoFollowUpSequencesForBusiness(businessId),
  ]);

  return {
    needsAttention: overview.counts.overdue,
    dueToday: overview.counts.dueToday,
    waiting: overview.counts.upcoming + sequences.filter((s) => s.sequence.isActive).length,
    activeSequences: sequences.filter((s) => s.sequence.isActive).length,
    history: Number(historyRows[0]?.count ?? 0),
  };
}

/**
 * Returns recent inquiries and quotes for the quick-create follow-up picker.
 * Limited to 20 most recent open records.
 */
export async function getRecentRecordsForFollowUpCreate(
  businessId: string,
): Promise<{ kind: "inquiry" | "quote"; id: string; label: string }[]> {
  const [recentInquiries, recentQuotes] = await Promise.all([
    db
      .select({
        id: inquiries.id,
        customerName: inquiries.customerName,
        subject: inquiries.subject,
        createdAt: inquiries.createdAt,
      })
      .from(inquiries)
      .where(eq(inquiries.businessId, businessId))
      .orderBy(desc(inquiries.createdAt))
      .limit(10),
    db
      .select({
        id: quotes.id,
        customerName: quotes.customerName,
        quoteNumber: quotes.quoteNumber,
        title: quotes.title,
        createdAt: quotes.createdAt,
      })
      .from(quotes)
      .where(and(eq(quotes.businessId, businessId), isNull(quotes.deletedAt)))
      .orderBy(desc(quotes.createdAt))
      .limit(10),
  ]);

  const results: { kind: "inquiry" | "quote"; id: string; label: string; createdAt: Date }[] = [];

  for (const inquiry of recentInquiries) {
    const label = inquiry.customerName
      ? `Inquiry: ${inquiry.customerName}${inquiry.subject ? ` — ${inquiry.subject}` : ""}`
      : `Inquiry${inquiry.subject ? `: ${inquiry.subject}` : ""}`;
    results.push({ kind: "inquiry", id: inquiry.id, label, createdAt: inquiry.createdAt });
  }

  for (const quote of recentQuotes) {
    const label = quote.quoteNumber
      ? `Quote ${quote.quoteNumber}${quote.customerName ? ` — ${quote.customerName}` : ""}`
      : quote.title
        ? `Quote: ${quote.title}`
        : `Quote${quote.customerName ? `: ${quote.customerName}` : ""}`;
    results.push({ kind: "quote", id: quote.id, label, createdAt: quote.createdAt });
  }

  return results
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 20)
    .map(({ kind, id, label }) => ({ kind, id, label }));
}

/**
 * Returns business members (userId, name, email) for the reassign picker.
 */
export async function getBusinessMembersForReassign(
  businessId: string,
): Promise<{ userId: string; name: string; email: string }[]> {
  const { businessMembers, user } = await import("@/lib/db/schema");

  const rows = await db
    .select({
      userId: businessMembers.userId,
      name: user.name,
      email: user.email,
    })
    .from(businessMembers)
    .innerJoin(user, eq(businessMembers.userId, user.id))
    .where(eq(businessMembers.businessId, businessId))
    .orderBy(asc(user.name));

  return rows.map((row) => ({
    userId: row.userId,
    name: row.name,
    email: row.email,
  }));
}

