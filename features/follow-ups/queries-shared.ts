/**
 * Shared follow-up read model: row shape, selection, base query, list
 * conditions/ordering, day bounds, and row-to-view mapping.
 */
import "server-only";

import {
  asc,
  desc,
  eq,
  gte,
  ilike,
  isNull,
  lt,
  or,
  sql,
} from "drizzle-orm";

import type {
  FollowUpListQueryFilters,
  FollowUpView,
} from "@/features/follow-ups/types";
import {
  addCalendarDays,
  buildFollowUpSuggestedMessage,
  buildQuoteFollowUpWhyNow,
  getBusinessDayStartInstant,
  getFollowUpDueBucket,
  getFollowUpNextActionLabel,
  getTodayDateStringInTimezone,
} from "@/features/follow-ups/utils";
import { getPublicQuoteUrl } from "@/features/quotes/utils";
import {
  getEntitlementPolicy,
  selfHostedEntitlementPlan,
} from "@/lib/deployment";
import { db } from "@/lib/db/client";
import {
  businesses,
  followUps,
  inquiries,
  quotes,
} from "@/lib/db/schema";
import { env } from "@/lib/env";
import type { PlanTier } from "@/lib/plans/plans";
import { likePattern } from "@/lib/sql-patterns";

export const followUpOverviewLimit = 4;

export type FollowUpRow = {
  id: string;
  businessId: string;
  businessName: string;
  businessTimezone: string;
  businessPlan: PlanTier;
  inquiryId: string | null;
  quoteId: string | null;
  assignedToUserId: string | null;
  createdByUserId: string | null;
  title: string;
  reason: string;
  channel: FollowUpView["channel"];
  sendMode: FollowUpView["sendMode"];
  category: string;
  recurrence: string;
  recurrenceCount: number;
  recurrenceLimit: number | null;
  terminationCondition: string | null;
  dueAt: Date;
  completedAt: Date | null;
  skippedAt: Date | null;
  snoozedUntil: Date | null;
  completionNote: string | null;
  status: FollowUpView["status"];
  createdAt: Date;
  updatedAt: Date;
  inquiryCustomerName: string | null;
  inquiryCustomerEmail: string | null;
  inquiryCustomerContactMethod: string | null;
  inquiryCustomerContactHandle: string | null;
  inquirySubject: string | null;
  quoteCustomerName: string | null;
  quoteCustomerEmail: string | null;
  quoteCustomerContactMethod: string | null;
  quoteCustomerContactHandle: string | null;
  quoteNumber: string | null;
  quoteTitle: string | null;
  quotePublicToken: string | null;
  quoteViewedAt: Date | null;
  quoteStatus: string | null;
  quoteTotalInCents: number | null;
  quoteCurrency: string | null;
  quoteSentAt: Date | null;
  quoteRespondedAt: Date | null;
  autoFollowUpEnabled: boolean | null;
  autoFollowUpDelayDays: number | null;
  autoFollowUpMaxAttempts: number | null;
  autoFollowUpAttempts: number | null;
  autoFollowUpLastSentAt: Date | null;
  autoFollowUpStoppedAt: Date | null;
};

/**
 * UTC bounds of the business-local "today" and "tomorrow".
 *
 * Due dates are stored as instants anchored at 9 AM in the business timezone,
 * so the day buckets must be cut at business-local midnight — not UTC
 * midnight, which would shift every bucket by a day east of Greenwich.
 */
export function getBusinessDayBounds(timezone: string, now = new Date()) {
  const today = getTodayDateStringInTimezone(timezone, now);
  const tomorrow = addCalendarDays(today, 1);

  return {
    today,
    tomorrow,
    todayStart: getBusinessDayStartInstant(today, timezone),
    tomorrowStart: getBusinessDayStartInstant(tomorrow, timezone),
  };
}

export function getQuotePublicUrl(publicToken: string | null) {
  if (!publicToken) {
    return null;
  }

  return new URL(getPublicQuoteUrl(publicToken), env.BETTER_AUTH_URL).toString();
}

export function mapFollowUpRow(row: FollowUpRow): FollowUpView {
  const quotePublicUrl = getQuotePublicUrl(row.quotePublicToken);
  const isQuoteFollowUp = Boolean(row.quoteId);
  const customerName =
    row.quoteCustomerName ?? row.inquiryCustomerName ?? "Customer";
  const customerEmail = row.quoteCustomerEmail ?? row.inquiryCustomerEmail;
  const customerContactMethod =
    row.quoteCustomerContactMethod ?? row.inquiryCustomerContactMethod;
  const customerContactHandle =
    row.quoteCustomerContactHandle ?? row.inquiryCustomerContactHandle;
  const dueBucket = getFollowUpDueBucket({
    status: row.status,
    dueAt: row.dueAt,
  }, undefined, row.businessTimezone);
  const quoteContext = isQuoteFollowUp
    ? {
        status: row.quoteStatus,
        totalInCents: row.quoteTotalInCents,
        currency: row.quoteCurrency,
        sentAt: row.quoteSentAt,
        viewedAt: row.quoteViewedAt,
        respondedAt: row.quoteRespondedAt,
      }
    : null;

  return {
    id: row.id,
    businessId: row.businessId,
    businessTimezone: row.businessTimezone,
    businessPlan: getEntitlementPolicy() === "full"
      ? selfHostedEntitlementPlan
      : (row.businessPlan as PlanTier),
    inquiryId: row.inquiryId,
    quoteId: row.quoteId,
    assignedToUserId: row.assignedToUserId,
    createdByUserId: row.createdByUserId,
    title: row.title,
    reason: row.reason,
    category: (row.category === "post_win" ? "post_win" : "sales") as FollowUpView["category"],
    channel: row.channel,
    sendMode: row.sendMode ?? "manual",
    recurrence: (row.recurrence ?? "none") as FollowUpView["recurrence"],
    recurrenceCount: row.recurrenceCount ?? 0,
    recurrenceLimit: row.recurrenceLimit ?? null,
    terminationCondition: (row.terminationCondition as FollowUpView["terminationCondition"]) ?? null,
    dueAt: row.dueAt,
    completedAt: row.completedAt,
    skippedAt: row.skippedAt,
    snoozedUntil: row.snoozedUntil,
    completionNote: row.completionNote,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    dueBucket,
    customerName,
    customerEmail,
    customerContactMethod,
    customerContactHandle,
    related: isQuoteFollowUp
      ? {
          kind: "quote",
          id: row.quoteId!,
          label: row.quoteNumber
            ? `Quote ${row.quoteNumber}`
            : row.quoteTitle
              ? `Quote: ${row.quoteTitle}`
              : "Quote",
        }
      : {
          kind: "inquiry",
          id: row.inquiryId!,
          label: row.inquirySubject
            ? `Inquiry: ${row.inquirySubject}`
            : "Inquiry",
        },
    quoteNumber: row.quoteNumber,
    quoteTitle: row.quoteTitle,
    quotePublicUrl,
    quoteViewedAt: row.quoteViewedAt,
    source: row.sendMode === "automatic" ? "automatic_sequence" : "manual",
    whyNow: isQuoteFollowUp
      ? buildQuoteFollowUpWhyNow({
          dueAt: row.dueAt,
          dueBucket,
          quoteStatus: row.quoteStatus,
          sentAt: row.quoteSentAt,
          viewedAt: row.quoteViewedAt,
          respondedAt: row.quoteRespondedAt,
        })
      : null,
    nextActionLabel: getFollowUpNextActionLabel({
      channel: row.channel,
      relatedKind: isQuoteFollowUp ? "quote" : "inquiry",
    }),
    quoteContext,
    suggestedMessage: buildFollowUpSuggestedMessage({
      kind: isQuoteFollowUp ? "quote" : "inquiry",
      businessName: row.businessName,
      customerName,
      quoteUrl: quotePublicUrl,
      quoteViewedAt: row.quoteViewedAt,
    }),
  };
}

export function getFollowUpSelection() {
  return {
    id: followUps.id,
    businessId: followUps.businessId,
    businessName: businesses.name,
    businessTimezone: businesses.timezone,
    businessPlan: businesses.plan,
    inquiryId: followUps.inquiryId,
    quoteId: followUps.quoteId,
    assignedToUserId: followUps.assignedToUserId,
    createdByUserId: followUps.createdByUserId,
    title: followUps.title,
    reason: followUps.reason,
    category: followUps.category,
    channel: followUps.channel,
    sendMode: followUps.sendMode,
    recurrence: followUps.recurrence,
    recurrenceCount: followUps.recurrenceCount,
    recurrenceLimit: followUps.recurrenceLimit,
    terminationCondition: followUps.terminationCondition,
    dueAt: followUps.dueAt,
    completedAt: followUps.completedAt,
    skippedAt: followUps.skippedAt,
    snoozedUntil: followUps.snoozedUntil,
    completionNote: followUps.completionNote,
    status: followUps.status,
    createdAt: followUps.createdAt,
    updatedAt: followUps.updatedAt,
    inquiryCustomerName: inquiries.customerName,
    inquiryCustomerEmail: inquiries.customerEmail,
    inquiryCustomerContactMethod: inquiries.customerContactMethod,
    inquiryCustomerContactHandle: inquiries.customerContactHandle,
    inquirySubject: inquiries.subject,
    quoteCustomerName: quotes.customerName,
    quoteCustomerEmail: quotes.customerEmail,
    quoteCustomerContactMethod: quotes.customerContactMethod,
    quoteCustomerContactHandle: quotes.customerContactHandle,
    quoteNumber: quotes.quoteNumber,
    quoteTitle: quotes.title,
    quotePublicToken: quotes.publicToken,
    quoteViewedAt: quotes.publicViewedAt,
    quoteStatus: quotes.status,
    quoteTotalInCents: quotes.totalInCents,
    quoteCurrency: quotes.currency,
    quoteSentAt: quotes.sentAt,
    quoteRespondedAt: quotes.customerRespondedAt,
    autoFollowUpEnabled: quotes.autoFollowUpEnabled,
    autoFollowUpDelayDays: quotes.autoFollowUpDelayDays,
    autoFollowUpMaxAttempts: quotes.autoFollowUpMaxAttempts,
    autoFollowUpAttempts: quotes.autoFollowUpAttempts,
    autoFollowUpLastSentAt: quotes.autoFollowUpLastSentAt,
    autoFollowUpStoppedAt: quotes.autoFollowUpStoppedAt,
  };
}

export function getFollowUpBaseQuery() {
  return db
    .select(getFollowUpSelection())
    .from(followUps)
    .innerJoin(businesses, eq(followUps.businessId, businesses.id))
    .leftJoin(inquiries, eq(followUps.inquiryId, inquiries.id))
    .leftJoin(quotes, eq(followUps.quoteId, quotes.id));
}

export function getFollowUpListConditions({
  businessId,
  filters,
  timezone,
}: {
  businessId: string;
  filters: FollowUpListQueryFilters;
  timezone: string;
}) {
  const { todayStart, tomorrowStart } = getBusinessDayBounds(timezone);
  const conditions = [eq(followUps.businessId, businessId), isNull(followUps.deletedAt)];

  if (filters.status !== "all") {
    conditions.push(eq(followUps.status, filters.status));
  }

  // The due buckets only make sense for open work. Applying them on top of a
  // terminal status filter would ask for `status = 'completed' AND status =
  // 'pending'` and silently return nothing.
  const appliesToPendingOnly =
    filters.due !== "all" &&
    (filters.status === "all" || filters.status === "pending");

  if (appliesToPendingOnly) {
    conditions.push(eq(followUps.status, "pending"));
  }

  if (appliesToPendingOnly && filters.due === "overdue") {
    conditions.push(lt(followUps.dueAt, todayStart));
  }

  if (appliesToPendingOnly && filters.due === "today") {
    conditions.push(gte(followUps.dueAt, todayStart));
    conditions.push(lt(followUps.dueAt, tomorrowStart));
  }

  if (appliesToPendingOnly && filters.due === "upcoming") {
    conditions.push(gte(followUps.dueAt, tomorrowStart));
  }

  if (filters.q) {
    // `q` is untrusted text: `%` and `_` are LIKE wildcards and would widen
    // the search beyond what the owner typed.
    const pattern = likePattern(filters.q);

    conditions.push(
      or(
        ilike(followUps.title, pattern),
        ilike(followUps.reason, pattern),
        ilike(inquiries.customerName, pattern),
        ilike(inquiries.customerEmail, pattern),
        ilike(inquiries.subject, pattern),
        ilike(inquiries.details, pattern),
        ilike(quotes.customerName, pattern),
        ilike(quotes.customerEmail, pattern),
        ilike(quotes.quoteNumber, pattern),
        ilike(quotes.title, pattern),
      )!,
    );
  }

  return conditions;
}

export function getFollowUpOrderBy(sort: FollowUpListQueryFilters["sort"]) {
  const pendingFirst = sql`case when ${followUps.status} = 'pending' then 0 else 1 end`;

  switch (sort) {
    case "due_desc":
      return [pendingFirst, desc(followUps.dueAt), desc(followUps.createdAt)];
    case "newest":
      return [desc(followUps.createdAt)];
    case "due_asc":
    default:
      return [pendingFirst, asc(followUps.dueAt), desc(followUps.createdAt)];
  }
}

