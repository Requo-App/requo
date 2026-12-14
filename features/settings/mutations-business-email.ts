/** Email template settings update: per-kind template bodies and toggles. */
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
  UpdateBusinessEmailTemplateSettingsInput,
  UpdateBusinessSettingsResult,
} from "./mutations-business-shared";
export async function updateBusinessEmailTemplateSettings({
  businessId,
  actorUserId,
  values,
  templateKind = "quote",
}: UpdateBusinessEmailTemplateSettingsInput): Promise<UpdateBusinessSettingsResult> {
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

  const emailTemplates = await import("@/features/settings/email-templates");

  const normalized =
    templateKind === "invoice"
      ? emailTemplates.normalizeInvoiceEmailTemplate({
          version: 2,
          subject: values.subject,
          blocks: values.blocks,
        })
      : templateKind === "follow-up"
        ? emailTemplates.normalizeQuoteFollowUpTemplate({
            version: 2,
            subject: values.subject,
            blocks: values.blocks,
          })
        : emailTemplates.normalizeQuoteEmailTemplate({
            version: 2,
            subject: values.subject,
            blocks: values.blocks,
          });
  const defaults =
    templateKind === "invoice"
      ? emailTemplates.defaultInvoiceEmailTemplate()
      : templateKind === "follow-up"
        ? emailTemplates.defaultQuoteFollowUpTemplate()
        : emailTemplates.defaultQuoteEmailTemplate();
  const hasAnyOverride =
    JSON.stringify(normalized) !== JSON.stringify(defaults);

  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(businesses)
      .set({
        ...(templateKind === "invoice"
          ? { invoiceEmailTemplate: hasAnyOverride ? normalized : null }
          : templateKind === "follow-up"
            ? { quoteFollowUpTemplate: hasAnyOverride ? normalized : null }
            : { quoteEmailTemplate: hasAnyOverride ? normalized : null }),
        updatedAt: now,
      })
      .where(eq(businesses.id, businessId));

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      actorUserId,
      type: "business.email_template_updated",
      summary: "Email template settings updated.",
      metadata: {
        templateKind,
        hasCustomTemplate: Boolean(hasAnyOverride),
        blockCount: normalized.blocks.length,
        hiddenBlockCount: normalized.blocks.filter(
          (block) => block.visible === false,
        ).length,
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
