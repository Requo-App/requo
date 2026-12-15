/** Quote settings update: defaults applied to new quotes. */
/**
 * Business settings updates: general, quote, email-template, notification, and agent settings.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  activityLogs,
  businesses,
} from "@/lib/db/schema";
import { newEntityId } from "@/lib/ids";
import type {
  UpdateBusinessQuoteSettingsInput,
  UpdateBusinessSettingsResult,
} from "./mutations-business-shared";
export async function updateBusinessQuoteSettings({
  businessId,
  actorUserId,
  values,
}: UpdateBusinessQuoteSettingsInput): Promise<UpdateBusinessSettingsResult> {
  const [business] = await db
    .select({
      id: businesses.id,
      slug: businesses.slug,
    })
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .limit(1);

  if (!business) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(businesses)
      .set({
        defaultQuoteNotes: values.defaultQuoteNotes ?? null,
        defaultQuoteTerms: values.defaultQuoteTerms ?? null,
        defaultQuoteValidityDays: values.defaultQuoteValidityDays,
        sendInquiryAckEmail: values.sendInquiryAckEmail,
        autoDraftQuoteOnQualify: values.autoDraftQuoteOnQualify,
        autoArchiveStaleInquiries: values.autoArchiveStaleInquiries,
        autoArchiveStaleInquiryDays: values.autoArchiveStaleInquiryDays,
        autoFollowUpOnQuoteViewed: values.autoFollowUpOnQuoteViewed,
        quoteViewedFollowUpDelayDays: values.quoteViewedFollowUpDelayDays,
        updatedAt: now,
      })
      .where(eq(businesses.id, businessId));

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      actorUserId,
      type: "business.quote_settings_updated",
      summary: "Quote settings updated.",
      metadata: {
        defaultQuoteValidityDays: values.defaultQuoteValidityDays,
        hasDefaultQuoteNotes: Boolean(values.defaultQuoteNotes?.trim()),
        hasDefaultQuoteTerms: Boolean(values.defaultQuoteTerms?.trim()),
        sendInquiryAckEmail: values.sendInquiryAckEmail,
        autoDraftQuoteOnQualify: values.autoDraftQuoteOnQualify,
        autoArchiveStaleInquiries: values.autoArchiveStaleInquiries,
        autoArchiveStaleInquiryDays: values.autoArchiveStaleInquiryDays,
        autoFollowUpOnQuoteViewed: values.autoFollowUpOnQuoteViewed,
        quoteViewedFollowUpDelayDays: values.quoteViewedFollowUpDelayDays,
      },
      createdAt: now,
      updatedAt: now,
    });
  });

  return {
    ok: true,
    previousSlug: business.slug,
    nextSlug: business.slug,
  };
}
