/**
 * Business settings updates: general, quote, email-template, notification, and agent settings.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq, isNull, ne } from "drizzle-orm";

import type {
  BusinessAgentSettingsInput,
  BusinessEmailTemplateSettingsInput,
  BusinessGeneralSettingsInput,
  BusinessNotificationSettingsInput,
  BusinessQuoteSettingsInput,
} from "@/features/settings/schemas";
import { resolveSafeContentType } from "@/lib/files";
import {
  sanitizeBusinessLogoFileName,
  businessLogoBucket,
  businessLogoExtensionToMimeType,
} from "@/features/settings/utils";
import { db } from "@/lib/db/client";
import {
  activityLogs,
  services,
  businesses,
} from "@/lib/db/schema";
import { getObjectStorage } from "@/lib/storage";
import { newEntityId, prefixedId } from "@/lib/ids";

type UpdateBusinessGeneralSettingsInput = {
  businessId: string;
  actorUserId: string;
  values: BusinessGeneralSettingsInput;
};

type UpdateBusinessQuoteSettingsInput = {
  businessId: string;
  actorUserId: string;
  values: BusinessQuoteSettingsInput;
};

type UpdateBusinessNotificationSettingsInput = {
  businessId: string;
  actorUserId: string;
  values: BusinessNotificationSettingsInput;
};

type UpdateBusinessAgentSettingsInput = {
  businessId: string;
  actorUserId: string;
  values: BusinessAgentSettingsInput;
};

type UpdateBusinessEmailTemplateSettingsInput = {
  businessId: string;
  actorUserId: string;
  values: BusinessEmailTemplateSettingsInput;
  templateKind?: "quote" | "invoice" | "follow-up";
};

export type UpdateBusinessSettingsResult =
  | { ok: true; previousSlug: string; nextSlug: string }
  | { ok: false; reason: "not-found" | "slug-taken" };

export async function updateBusinessSettings({
  businessId,
  actorUserId,
  values,
}: UpdateBusinessGeneralSettingsInput): Promise<UpdateBusinessSettingsResult> {
  const [currentBusiness] = await db
    .select({
      id: businesses.id,
      slug: businesses.slug,
      shortDescription: businesses.shortDescription,
      website: businesses.website,
      logoStoragePath: businesses.logoStoragePath,
      logoContentType: businesses.logoContentType,
    })
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .limit(1);

  if (!currentBusiness) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  const [conflictingBusiness] = await db
    .select({ id: businesses.id })
    .from(businesses)
    .where(and(eq(businesses.slug, values.slug), ne(businesses.id, businessId)))
    .limit(1);

  if (conflictingBusiness) {
    return {
      ok: false,
      reason: "slug-taken",
    };
  }

  const now = new Date();
  const logoFile = values.logo;
  const storage = logoFile ? getObjectStorage() : null;
  const previousLogoStoragePath = currentBusiness.logoStoragePath;
  const nextLogoContentType = logoFile
    ? resolveSafeContentType(logoFile, {
        extensionToMimeType: businessLogoExtensionToMimeType,
        fallback: "application/octet-stream",
      })
    : null;
  const nextLogoStoragePath =
    logoFile && storage
      ? `${businessId}/logo/${prefixedId("asset")}-${sanitizeBusinessLogoFileName(
          logoFile.name,
        )}`
      : null;

  if (nextLogoStoragePath && storage && logoFile) {
    await storage.put({
      bucket: businessLogoBucket,
      path: nextLogoStoragePath,
      body: new Uint8Array(await logoFile.arrayBuffer()),
      contentType: nextLogoContentType ?? "application/octet-stream",
    });
  }

  try {
    await db.transaction(async (tx) => {
      const previousShortDescription = currentBusiness.shortDescription?.trim() || undefined;
      const nextShortDescription = values.shortDescription?.trim() || undefined;

      await tx
        .update(businesses)
        .set({
          name: values.name,
          slug: values.slug,
          countryCode: values.countryCode ?? null,
          shortDescription: values.shortDescription ?? null,
          contactEmail: values.contactEmail ?? null,
          website: values.website ?? null,
          logoStoragePath: values.removeLogo
            ? nextLogoStoragePath
            : nextLogoStoragePath ?? previousLogoStoragePath ?? null,
          logoContentType: values.removeLogo
            ? nextLogoContentType
            : nextLogoContentType ?? currentBusiness.logoContentType ?? null,
          defaultCurrency: values.defaultCurrency,
          defaultEmailSignature: values.defaultEmailSignature ?? null,
          updatedAt: now,
        })
        .where(eq(businesses.id, businessId));

      const serviceRows = await tx
        .select({
          id: services.id,
          inquiryPageConfig: services.inquiryPageConfig,
        })
        .from(services)
        .where(
          and(
            eq(services.businessId, businessId),
            isNull(services.archivedAt),
          ),
        );

      for (const service of serviceRows) {
        const currentBrandTagline =
          service.inquiryPageConfig?.brandTagline?.trim() || undefined;
        const shouldSyncBrandTagline =
          currentBrandTagline === previousShortDescription ||
          currentBrandTagline === undefined;

        if (!shouldSyncBrandTagline || currentBrandTagline === nextShortDescription) {
          continue;
        }

        await tx
          .update(services)
          .set({
            inquiryPageConfig: {
              ...service.inquiryPageConfig,
              brandTagline: nextShortDescription,
            },
            updatedAt: now,
          })
          .where(eq(services.id, service.id));
      }

      await tx.insert(activityLogs).values({
        id: newEntityId(),
        businessId,
        actorUserId,
        type: "business.settings_updated",
        summary: "Business settings updated.",
        metadata: {
          slug: values.slug,
          countryCode: values.countryCode ?? null,
          defaultCurrency: values.defaultCurrency,
          hasLogo: Boolean(logoFile || previousLogoStoragePath) && !values.removeLogo,
        },
        createdAt: now,
        updatedAt: now,
      });
    });
  } catch (error) {
    if (nextLogoStoragePath && storage) {
      try {
        await storage.delete({
          bucket: businessLogoBucket,
          path: nextLogoStoragePath,
        });
      } catch (cleanupError) {
        console.error(
          "Failed to clean up uploaded business logo after a database error.",
          cleanupError,
        );
      }
    }

    throw error;
  }

  const shouldRemovePreviousLogo =
    previousLogoStoragePath &&
    ((Boolean(nextLogoStoragePath) && nextLogoStoragePath !== previousLogoStoragePath) ||
      (values.removeLogo && !nextLogoStoragePath));

  if (shouldRemovePreviousLogo && previousLogoStoragePath) {
    try {
      await getObjectStorage().delete({
        bucket: businessLogoBucket,
        path: previousLogoStoragePath,
      });
    } catch (error) {
      console.error("Failed to clean up the previous business logo.", error);
    }
  }

  return {
    ok: true,
    previousSlug: currentBusiness.slug,
    nextSlug: values.slug,
  };
}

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

export async function updateBusinessAgentSettings({
  businessId,
  actorUserId,
  values,
}: UpdateBusinessAgentSettingsInput): Promise<UpdateBusinessSettingsResult> {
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
        agentEnabled: values.agentEnabled,
        agentConfig: {
          tone: values.tone,
          // Omit rather than store an empty string: the prompt builders treat
          // an absent value as "no instructions" and skip the block entirely.
          ...(values.agentInstructions
            ? { instructions: values.agentInstructions }
            : {}),
        },
        updatedAt: now,
      })
      .where(eq(businesses.id, businessId));

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      actorUserId,
      type: "business.ai_agent_settings_updated",
      summary: "Agent settings updated.",
      metadata: {
        // Persisted key from the AI-agent naming era. Keep it stable for
        // historical activity rows and external audit queries.
        aiAgentEnabled: values.agentEnabled,
        tone: values.tone,
        hasInstructions: Boolean(values.agentInstructions),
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
