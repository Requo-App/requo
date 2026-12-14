/**
 * Shared quote-mutation primitives: totals/AI resolution, activity insertion, stored-status reads, expiry row updates.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq, inArray } from "drizzle-orm";

import { terminateRecurringFollowUpsForRecords } from "@/features/follow-ups/mutations";
import { db } from "@/lib/db/client";
import { newEntityId } from "@/lib/ids";
import {
  activityLogs,
  quotes,
  } from "@/lib/db/schema";
import type { QuoteEditorInput } from "@/features/quotes/schemas";
import type { AiQuoteMissingInfoItem } from "@/lib/db/schema/quotes";
import type { QuoteStatus } from "@/features/quotes/types";
import {
  getTodayUtcDateString,
} from "@/features/quotes/utils";
import { archiveQuoteDiscussionsForQuoteIds } from "@/features/quote-discussions/mutations";

/**
 * Resolves the persisted provenance for a line item. When the owner edited a
 * generated item (the editor marks it with `owner_brief`), the item is
 * downgraded to `owner_set` and its library references are cleared — the
 * server never accepts stale AI provenance for a line the owner changed.
 */
function resolveItemAiProductStatus(
  item: QuoteEditorInput["items"][number],
) {
  const ownerEdited = item.aiReview?.pricingSource === "owner_brief";

  if (ownerEdited) {
    return {
      aiProductStatus: "owner_set" as const,
      aiProductLibraryEntryId: null,
      aiProductLibraryItemId: null,
      aiEvidence: null,
    };
  }

  const evidence = item.aiEvidence;

  return {
    aiProductStatus: item.aiProductStatus ?? null,
    aiProductLibraryEntryId: item.aiProductLibraryEntryId ?? null,
    aiProductLibraryItemId: item.aiProductLibraryItemId ?? null,
    aiEvidence: evidence
      ? {
          entryId: evidence.entryId ?? null,
          itemId: evidence.itemId ?? null,
          sourceLabel: evidence.sourceLabel ?? null,
          matchType: evidence.matchType ?? "none",
          reason: evidence.reason ?? "",
        }
      : null,
  };
}

export function resolveQuoteAiMissingInfo(
  quote: QuoteEditorInput,
): AiQuoteMissingInfoItem[] | null {
  if (!quote.aiMissingInfo?.length) {
    return null;
  }

  return quote.aiMissingInfo.map((item) => ({
    label: item.label,
    question: item.question,
    critical: item.critical ?? false,
  }));
}

/**
 * Builds the persisted line items and the quote totals.
 *
 * `existingItemIds` carries the ids already stored for the quote. A submitted
 * line that still exists keeps its id, so the customer's per-item revision
 * comments keep pointing at the right row; a new line gets a fresh id.
 */
export function calculateQuoteTotals(
  input: QuoteEditorInput,
  existingItemIds?: Set<string>,
) {
  const items = input.items.map((item, index) => ({
    id:
      existingItemIds?.has(item.id) === true ? item.id : newEntityId(),
    description: item.description,
    quantity: item.quantity,
    unitPriceInCents: item.unitPriceInCents,
    lineTotalInCents: item.quantity * item.unitPriceInCents,
    position: index,
    ...resolveItemAiProductStatus(item),
  }));
  const subtotalInCents = items.reduce(
    (sum, item) => sum + item.lineTotalInCents,
    0,
  );
  const taxInCents = input.taxInCents ?? 0;
  const totalInCents = subtotalInCents - input.discountInCents + taxInCents;

  return {
    items,
    subtotalInCents,
    discountInCents: input.discountInCents,
    taxInCents,
    totalInCents,
  };
}

export function isRetryableUniqueConflict(error: unknown) {
  const retryableConstraints = new Set([
    "quotes_business_quote_number_unique",
    "quotes_public_token_unique",
    "quotes_public_token_hash_unique",
    "quote_acceptances_quote_version_unique",
  ]);
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }
  if ((error as { code?: unknown }).code !== "23505") return false;
  const names = [
    (error as Record<string, unknown>).constraint_name,
    (error as Record<string, unknown>).constraint,
  ];
  return names.some((name) => typeof name === "string" && retryableConstraints.has(name));
}

export function truncateNotificationMessage(
  value: string | null | undefined,
  maxLength = 120,
) {
  const trimmedValue = value?.trim();

  if (!trimmedValue) {
    return null;
  }

  if (trimmedValue.length <= maxLength) {
    return trimmedValue;
  }

  return `${trimmedValue.slice(0, maxLength - 3).trimEnd()}...`;
}

export function getStoredEffectiveQuoteStatus(
  status: QuoteStatus,
  validUntil: string,
) {
  return status === "sent" && validUntil < getTodayUtcDateString()
    ? "expired"
    : status;
}

export async function insertQuoteActivity(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  {
    businessId,
    inquiryId,
    quoteId,
    actorUserId,
    type,
    summary,
    metadata,
    now,
  }: {
    businessId: string;
    inquiryId?: string | null;
    quoteId: string;
    actorUserId?: string | null;
    type: string;
    summary: string;
    metadata?: Record<string, unknown>;
    now: Date;
  },
) {
  await tx.insert(activityLogs).values({
    id: newEntityId(),
    businessId,
    inquiryId: inquiryId ?? null,
    quoteId,
    actorUserId: actorUserId ?? null,
    type,
    summary,
    metadata: metadata ?? {},
    createdAt: now,
    updatedAt: now,
  });
}

export async function expireQuoteRows(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  rows: Array<{
    id: string;
    businessId: string;
    inquiryId: string | null;
    quoteNumber: string;
  }>,
) {
  if (!rows.length) {
    return { count: 0, expired: [] as typeof rows };
  }

  const now = new Date();

  // Repeat businessId on the write as well as the read. The caller already
  // selected these rows by tenant, but every UPDATE in a multi-tenant table
  // must carry the predicate so a future caller cannot expire another
  // business's quotes by id alone.
  const expired = await tx
    .update(quotes)
    .set({
      status: "expired",
      updatedAt: now,
    })
    .where(
      and(
        inArray(quotes.id, rows.map((row) => row.id)),
        inArray(
          quotes.businessId,
          [...new Set(rows.map((row) => row.businessId))],
        ),
        eq(quotes.status, "sent"),
      ),
    )
    .returning({ id: quotes.id });

  const expiredIds = new Set(expired.map((row) => row.id));
  const expiredRows = rows.filter((row) => expiredIds.has(row.id));

  if (expiredRows.length === 0) {
    return { count: 0, expired: [] as typeof rows };
  }

  await tx.insert(activityLogs).values(
    expiredRows.map((row) => ({
      id: newEntityId(),
      businessId: row.businessId,
      inquiryId: row.inquiryId,
      quoteId: row.id,
      actorUserId: null,
      type: "quote.expired",
      summary: `Quote ${row.quoteNumber} expired after its validity date passed.`,
      metadata: {
        quoteNumber: row.quoteNumber,
      },
      createdAt: now,
      updatedAt: now,
    })),
  );

  await archiveQuoteDiscussionsForQuoteIds(
    tx,
    expiredRows.map((row) => row.id),
    now,
  );

  return { count: expiredRows.length, expired: expiredRows };
}

/**
 * Stop the recurring follow-up series of quotes that just expired.
 *
 * Runs after the expiry transaction commits so the follow-up rows are not
 * locked inside the quote transaction.
 */
export async function terminateFollowUpsForExpiredQuotes(
  expired: Array<{ id: string; businessId: string }>,
) {
  const byBusiness = new Map<string, string[]>();

  for (const row of expired) {
    const ids = byBusiness.get(row.businessId) ?? [];
    ids.push(row.id);
    byBusiness.set(row.businessId, ids);
  }

  for (const [businessId, quoteIds] of byBusiness) {
    await terminateRecurringFollowUpsForRecords({
      businessId,
      records: quoteIds.map((quoteId) => ({ quoteId, newStatus: "expired" })),
    });
  }
}

export type UpdateQuoteRecordStateForBusinessInput = {
  businessId: string;
  quoteId: string;
  actorUserId: string;
};
