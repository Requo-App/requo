/**
 * Shared quote query primitives: effective-status/record-state SQL, expiry sync scheduling, list conditions.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import {
  and,
  eq,
  ilike,
  isNotNull,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { after } from "next/server";
import { cache } from "react";

import {
  quotes,
  } from "@/lib/db/schema";
import {
  syncExpiredQuoteForPublicToken,
  syncExpiredQuotesForBusiness,
} from "@/features/quotes/mutations";
import { likePattern } from "@/lib/sql-patterns";
import type {
  QuoteListQueryFilters,
  QuoteRecordView,
  QuoteStatus,
} from "@/features/quotes/types";

export const getEffectiveQuoteStatus = sql<QuoteStatus>`case
  when ${quotes.status} = 'sent' and ${quotes.validUntil} < current_date then 'expired'::quote_status
  else ${quotes.status}
end`;

export const getQuoteRecordState = sql<QuoteRecordView>`case
  when ${quotes.archivedAt} is not null then 'archived'
  else 'active'
end`;

export const scheduleExpiredQuotesSyncForBusiness = cache((businessId: string) => {
  after(async () => {
    try {
      await syncExpiredQuotesForBusiness(businessId);
    } catch (error) {
      console.error("Failed to reconcile expired quotes for business.", error);
    }
  });
});

export const scheduleExpiredQuoteSyncForPublicToken = cache((token: string) => {
  after(async () => {
    try {
      await syncExpiredQuoteForPublicToken(token);
    } catch (error) {
      console.error("Failed to reconcile expired public quote.", error);
    }
  });
});

export type GetQuoteListForBusinessInput = {
  businessId: string;
  filters: QuoteListQueryFilters;
};

export function getNonDeletedQuoteCondition() {
  return isNull(quotes.deletedAt);
}

export function getOperationalQuoteCondition() {
  return and(isNull(quotes.deletedAt), isNull(quotes.archivedAt));
}

function getQuoteViewCondition(view: QuoteRecordView) {
  switch (view) {
    case "archived":
      return and(isNull(quotes.deletedAt), isNotNull(quotes.archivedAt));
    case "active":
    default:
      return and(isNull(quotes.deletedAt), isNull(quotes.archivedAt));
  }
}

export function getQuoteListConditions({
  businessId,
  filters,
}: GetQuoteListForBusinessInput) {
  const conditions = [
    eq(quotes.businessId, businessId),
    getQuoteViewCondition(filters.view),
  ];

  if (filters.status !== "all") {
    conditions.push(
      sql`${getEffectiveQuoteStatus} = ${filters.status}::quote_status`,
    );
  }

  if (filters.q) {
    const pattern = likePattern(filters.q);

    conditions.push(
      or(
        ilike(quotes.quoteNumber, pattern),
        ilike(quotes.title, pattern),
        ilike(quotes.customerName, pattern),
        ilike(quotes.customerEmail, pattern),
      )!,
    );
  }

  return conditions;
}
