/** Service editor payload query. */
import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { getNormalizedInquiryFormConfig } from "@/features/inquiries/form-config";
import { getNormalizedInquiryPageConfig } from "@/features/inquiries/page-config";
import { normalizeBusinessType } from "@/features/inquiries/business-types";
import type {
  ServiceEditorView,
} from "@/features/settings/types";
import {
  getServiceCacheTags,
  settingsBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { db } from "@/lib/db/client";
import { inquiries, services, businesses } from "@/lib/db/schema";
import { resolveDeploymentPlan } from "@/lib/deployment";

export async function getServiceEditorForBusiness(
  businessId: string,
  serviceSlug: string,
): Promise<ServiceEditorView | null> {
  "use cache";

  cacheLife(settingsBusinessCacheLife);
  cacheTag(...getServiceCacheTags(businessId, serviceSlug));

  const [row, activeFormRows, inquiryRows] = await Promise.all([
    db
      .select({
        id: businesses.id,
        name: businesses.name,
        slug: businesses.slug,
        plan: businesses.plan,
        shortDescription: businesses.shortDescription,
        logoStoragePath: businesses.logoStoragePath,
        updatedAt: businesses.updatedAt,
        inquiryHeadline: businesses.inquiryHeadline,
        serviceId: services.id,
        serviceName: services.name,
        serviceSlug: services.slug,
        businessType: services.businessType,
        publicInquiryEnabled: services.publicInquiryEnabled,
        isDefault: services.isDefault,
        inquiryFormConfig: services.inquiryFormConfig,
        inquiryPageConfig: services.inquiryPageConfig,
      })
      .from(businesses)
      .innerJoin(
        services,
        and(
          eq(services.businessId, businesses.id),
          eq(services.slug, serviceSlug),
          isNull(services.archivedAt),
        ),
      )
      .where(eq(businesses.id, businessId))
      .limit(1),
    db
      .select({
        id: services.id,
      })
      .from(services)
      .where(
        and(
          eq(services.businessId, businessId),
          isNull(services.archivedAt),
        ),
      ),
    db
      .select({
        id: inquiries.id,
      })
      .from(inquiries)
      .innerJoin(
        services,
        eq(inquiries.serviceId, services.id),
      )
      .where(
        and(
          eq(services.businessId, businessId),
          eq(services.slug, serviceSlug),
        ),
      ),
  ]);

  const businessRow = row[0];

  if (!businessRow) {
    return null;
  }

  const businessType = normalizeBusinessType(businessRow.businessType);

  return {
    id: businessRow.id,
    name: businessRow.name,
    slug: businessRow.slug,
    plan: resolveDeploymentPlan(businessRow.plan),
    shortDescription: businessRow.shortDescription,
    logoStoragePath: businessRow.logoStoragePath,
    serviceId: businessRow.serviceId,
    serviceName: businessRow.serviceName,
    serviceSlug: businessRow.serviceSlug,
    businessType,
    publicInquiryEnabled: businessRow.publicInquiryEnabled,
    isDefault: businessRow.isDefault,
    inquiryFormConfig: getNormalizedInquiryFormConfig(businessRow.inquiryFormConfig, {
      businessType,
    }),
    inquiryPageConfig: getNormalizedInquiryPageConfig(businessRow.inquiryPageConfig, {
      businessName: businessRow.name,
      businessShortDescription: businessRow.shortDescription,
      legacyInquiryHeadline: businessRow.inquiryHeadline,
      businessType,
    }),
    updatedAt: businessRow.updatedAt,
    activeFormCount: activeFormRows.length,
    submittedInquiryCount: inquiryRows.length,
  };
}
