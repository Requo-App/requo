/** Quote send-event logging and public-view recording. */
/**
 * Quote sending: send gates, mark-sent, uncertainty acknowledgment, send-event logging, public-view recording.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq, inArray, isNull } from "drizzle-orm";

import { notifyOwnerQuoteViewed } from "@/features/quotes/defaults";
import { db } from "@/lib/db/client";
import {
  quotes,
  } from "@/lib/db/schema";

import { insertQuoteActivity } from "./mutations-shared";

type LogQuoteSendEventInput = {
  businessId: string;
  quoteId: string;
  inquiryId: string | null;
  actorUserId: string;
  eventType: string;
  channel?: string;
};

const sendEventSummaries: Record<string, string> = {
  copied_link: "Quote link copied",
  copied_message: "Quote message copied",
  opened_email_app: "Email compose opened",
  copied_followup: "Follow-up message copied",
};

export async function logQuoteSendEvent({
  businessId,
  quoteId,
  inquiryId,
  actorUserId,
  eventType,
  channel,
}: LogQuoteSendEventInput) {
  const now = new Date();
  const channelLabel = channel ? ` via ${channel}` : "";
  const baseSummary =
    sendEventSummaries[eventType] ?? "Quote send action recorded";
  const summary = `${baseSummary}${channelLabel}.`;

  await db.transaction(async (tx) => {
    await insertQuoteActivity(tx, {
      businessId,
      inquiryId,
      quoteId,
      actorUserId,
      type: `quote.send.${eventType}`,
      summary,
      metadata: {
        eventType,
        ...(channel ? { channel } : {}),
      },
      now,
    });
  });
}

export async function recordQuotePublicViewAt(quoteId: string, businessId?: string) {
  const now = new Date();

  await db
    .update(quotes)
    .set({
      publicViewedAt: now,
      autoFollowUpStoppedAt: now,
    })
    .where(
      and(
        eq(quotes.id, quoteId),
        ...(businessId ? [eq(quotes.businessId, businessId)] : []),
        isNull(quotes.deletedAt),
        inArray(quotes.status, ["sent", "revision_requested", "accepted", "rejected", "expired", "voided"]),
      ),
    );

  // Notify the owner that the quote was viewed (always-on workflow default)
  if (businessId) {
    void notifyOwnerQuoteViewed(quoteId, businessId, now).catch((error) => {
      console.error("[quote.viewed] Failed to notify owner.", error);
    });
  }

  return now;
}

