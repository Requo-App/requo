/** Service page settings query. */
import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { getNormalizedInquiryFormConfig } from "@/features/inquiries/form-config";
import { getNormalizedInquiryPageConfig } from "@/features/inquiries/page-config";
import { normalizeBusinessType } from "@/features/inquiries/business-types";
import type {
  ServicePageSettingsView,
} from "@/features/settings/types";
import {
  getServiceCacheTags,
  getServicesCacheTags,
  settingsBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { db } from "@/lib/db/client";
import { services, businesses } from "@/lib/db/schema";
import { resolveDeploymentPlan } from "@/lib/deployment";

export async function getServicePageSettingsForBusiness(
  businessId: string,
  serviceSlug?: string,
): Promise<ServicePageSettingsView | null> {
  "use cache";

  cacheLife(settingsBusinessCacheLife);
  cacheTag(
    ...(
      serviceSlug
        ? getServiceCacheTags(businessId, serviceSlug)
        : getServicesCacheTags(businessId)
    ),
  );

  const [row] = await db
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
        serviceSlug
          ? eq(services.slug, serviceSlug)
          : eq(services.isDefault, true),
        isNull(services.archivedAt),
      ),
    )
    .where(eq(businesses.id, businessId))
    .limit(1);

  if (!row) {
    return null;
  }

  const businessType = normalizeBusinessType(row.businessType);

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    plan: resolveDeploymentPlan(row.plan),
    shortDescription: row.shortDescription,
    logoStoragePath: row.logoStoragePath,
    serviceId: row.serviceId,
    serviceName: row.serviceName,
    serviceSlug: row.serviceSlug,
    businessType,
    publicInquiryEnabled: row.publicInquiryEnabled,
    isDefault: row.isDefault,
    inquiryFormConfig: getNormalizedInquiryFormConfig(row.inquiryFormConfig, {
      businessType,
    }),
    inquiryPageConfig: getNormalizedInquiryPageConfig(row.inquiryPageConfig, {
      businessName: row.name,
      businessShortDescription: row.shortDescription,
      legacyInquiryHeadline: row.inquiryHeadline,
      businessType,
    }),
    updatedAt: row.updatedAt,
  };
}
