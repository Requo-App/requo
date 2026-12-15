/** Business settings query and logo asset lookup. */
import "server-only";

import { eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { getBusinessRecordState } from "@/features/businesses/lifecycle";
import type {
  BusinessSettingsView,
} from "@/features/settings/types";
import {
  getBusinessSettingsCacheTags,
  settingsBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { normalizeBusinessInstructions } from "@/lib/ai/business-instructions";
import { db } from "@/lib/db/client";
import { businesses } from "@/lib/db/schema";
import { resolveDeploymentPlan } from "@/lib/deployment";

export async function getBusinessSettingsForBusiness(
  businessId: string,
): Promise<BusinessSettingsView | null> {
  "use cache";

  cacheLife(settingsBusinessCacheLife);
  cacheTag(...getBusinessSettingsCacheTags(businessId));

  const [business] = await db
    .select({
      id: businesses.id,
      businessId: businesses.id,
      businessSlug: businesses.slug,
      plan: businesses.plan,
      name: businesses.name,
      slug: businesses.slug,
      recordState: getBusinessRecordState,
      archivedAt: businesses.archivedAt,
      deletedAt: businesses.deletedAt,
      countryCode: businesses.countryCode,
      businessType: businesses.businessType,
      shortDescription: businesses.shortDescription,
      contactEmail: businesses.contactEmail,
      website: businesses.website,
      logoStoragePath: businesses.logoStoragePath,
      logoContentType: businesses.logoContentType,
      defaultEmailSignature: businesses.defaultEmailSignature,
      defaultQuoteNotes: businesses.defaultQuoteNotes,
      defaultQuoteTerms: businesses.defaultQuoteTerms,
      quoteEmailTemplate: businesses.quoteEmailTemplate,
      invoiceEmailTemplate: businesses.invoiceEmailTemplate,
      quoteFollowUpTemplate: businesses.quoteFollowUpTemplate,
      defaultQuoteValidityDays: businesses.defaultQuoteValidityDays,
      sendInquiryAckEmail: businesses.sendInquiryAckEmail,
      autoDraftQuoteOnQualify: businesses.autoDraftQuoteOnQualify,
      autoArchiveStaleInquiries: businesses.autoArchiveStaleInquiries,
      autoArchiveStaleInquiryDays: businesses.autoArchiveStaleInquiryDays,
      autoFollowUpOnQuoteViewed: businesses.autoFollowUpOnQuoteViewed,
      quoteViewedFollowUpDelayDays: businesses.quoteViewedFollowUpDelayDays,
      notifyOnNewInquiry: businesses.notifyOnNewInquiry,
      notifyOnQuoteSent: businesses.notifyOnQuoteSent,
      notifyOnQuoteResponse: businesses.notifyOnQuoteResponse,
      notifyOnMemberInviteResponse: businesses.notifyOnMemberInviteResponse,
      notifyInAppOnNewInquiry: businesses.notifyInAppOnNewInquiry,
      notifyInAppOnQuoteSent: businesses.notifyInAppOnQuoteSent,
      notifyInAppOnQuoteResponse: businesses.notifyInAppOnQuoteResponse,
      notifyInAppOnMemberInviteResponse: businesses.notifyInAppOnMemberInviteResponse,
      notifyPushOnNewInquiry: businesses.notifyPushOnNewInquiry,
      notifyPushOnQuoteSent: businesses.notifyPushOnQuoteSent,
      notifyPushOnQuoteResponse: businesses.notifyPushOnQuoteResponse,
      notifyPushOnMemberInviteResponse: businesses.notifyPushOnMemberInviteResponse,
      notifyOnFollowUpReminder: businesses.notifyOnFollowUpReminder,
      notifyInAppOnFollowUpReminder: businesses.notifyInAppOnFollowUpReminder,
      notifyOnQuoteExpiring: businesses.notifyOnQuoteExpiring,
      notifyInAppOnQuoteExpiring: businesses.notifyInAppOnQuoteExpiring,
      defaultCurrency: businesses.defaultCurrency,
      agentEnabled: businesses.agentEnabled,
      agentConfig: businesses.agentConfig,
      activeBusinessCount: sql<number>`1`,
      updatedAt: businesses.updatedAt,
    })
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .limit(1);

  if (!business) return null;

  const agentConfig = business.agentConfig as
    | { tone?: string; instructions?: string }
    | null
    | undefined;

  const {
    normalizeInvoiceEmailTemplate,
    normalizeQuoteEmailTemplate,
    normalizeQuoteFollowUpTemplate,
  } = await import("@/features/settings/email-templates");

  return {
    ...business,
    plan: resolveDeploymentPlan(business.plan),
    quoteEmailTemplate: normalizeQuoteEmailTemplate(
      business.quoteEmailTemplate as Parameters<
        typeof normalizeQuoteEmailTemplate
      >[0],
    ),
    invoiceEmailTemplate: normalizeInvoiceEmailTemplate(
      business.invoiceEmailTemplate as Parameters<
        typeof normalizeInvoiceEmailTemplate
      >[0],
    ),
    quoteFollowUpTemplate: normalizeQuoteFollowUpTemplate(
      business.quoteFollowUpTemplate as Parameters<
        typeof normalizeQuoteFollowUpTemplate
      >[0],
    ),
    agentTone:
      typeof agentConfig?.tone === "string" &&
      ["friendly", "professional", "casual"].includes(agentConfig.tone)
        ? (agentConfig.tone as "friendly" | "professional" | "casual")
        : "friendly",
    agentInstructions:
      normalizeBusinessInstructions(agentConfig?.instructions) ?? "",
  };
}

export async function getBusinessLogoAssetForBusiness(businessId: string) {
  "use cache";

  cacheLife(settingsBusinessCacheLife);
  cacheTag(...getBusinessSettingsCacheTags(businessId));

  const [business] = await db
    .select({
      logoStoragePath: businesses.logoStoragePath,
      logoContentType: businesses.logoContentType,
    })
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .limit(1);

  return business ?? null;
}

