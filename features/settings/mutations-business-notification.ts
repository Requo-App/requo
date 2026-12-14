/** Notification settings update: in-app/push channel toggles. */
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
  UpdateBusinessNotificationSettingsInput,
  UpdateBusinessSettingsResult,
} from "./mutations-business-shared";
export async function updateBusinessNotificationSettings({
  businessId,
  actorUserId,
  values,
}: UpdateBusinessNotificationSettingsInput): Promise<UpdateBusinessSettingsResult> {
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
        notifyInAppOnNewInquiry: values.notifyInAppOnNewInquiry,
        notifyInAppOnQuoteSent: values.notifyInAppOnQuoteSent,
        notifyInAppOnQuoteResponse: values.notifyInAppOnQuoteResponse,
        notifyInAppOnMemberInviteResponse: values.notifyInAppOnMemberInviteResponse,
        notifyPushOnNewInquiry: values.notifyPushOnNewInquiry,
        notifyPushOnQuoteSent: values.notifyPushOnQuoteSent,
        notifyPushOnQuoteResponse: values.notifyPushOnQuoteResponse,
        notifyPushOnMemberInviteResponse: values.notifyPushOnMemberInviteResponse,
        notifyInAppOnFollowUpReminder: values.notifyInAppOnFollowUpReminder,
        notifyInAppOnQuoteExpiring: values.notifyInAppOnQuoteExpiring,
        updatedAt: now,
      })
      .where(eq(businesses.id, businessId));

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      actorUserId,
      type: "business.notification_settings_updated",
      summary: "Notification settings updated.",
      metadata: {
        notifyInAppOnNewInquiry: values.notifyInAppOnNewInquiry,
        notifyInAppOnQuoteSent: values.notifyInAppOnQuoteSent,
        notifyInAppOnQuoteResponse: values.notifyInAppOnQuoteResponse,
        notifyInAppOnMemberInviteResponse: values.notifyInAppOnMemberInviteResponse,
        notifyPushOnNewInquiry: values.notifyPushOnNewInquiry,
        notifyPushOnQuoteSent: values.notifyPushOnQuoteSent,
        notifyPushOnQuoteResponse: values.notifyPushOnQuoteResponse,
        notifyPushOnMemberInviteResponse: values.notifyPushOnMemberInviteResponse,
        notifyInAppOnFollowUpReminder: values.notifyInAppOnFollowUpReminder,
        notifyInAppOnQuoteExpiring: values.notifyInAppOnQuoteExpiring,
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
