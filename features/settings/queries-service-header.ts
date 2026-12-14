/** Service header query for the public/service surfaces. */
import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { normalizeBusinessType } from "@/features/inquiries/business-types";
import type {
  ServiceHeaderView,
} from "@/features/settings/types";
import {
  getServiceCacheTags,
  getBusinessSettingsCacheTags,
  settingsBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { db } from "@/lib/db/client";
import { services, businesses } from "@/lib/db/schema";
import { resolveDeploymentPlan } from "@/lib/deployment";

/**
 * Cheap identity lookup for the service editor route.
 *
 * The page header and its links only need the business/service identity, so this
 * runs a single joined row fetch instead of the full editor payload (normalized
 * form + page configs and the form/inquiry counts), which streams separately.
 *
 * Cached under the form's own tag set so form edits (and business-level
 * settings such as the logo) invalidate it alongside the editor payload.
 */
export async function getServiceHeaderForBusiness(
  businessId: string,
  serviceSlug: string,
): Promise<ServiceHeaderView | null> {
  "use cache";

  cacheLife(settingsBusinessCacheLife);
  cacheTag(...getBusinessSettingsCacheTags(businessId));
  cacheTag(...getServiceCacheTags(businessId, serviceSlug));

  const [row] = await db
    .select({
      id: businesses.id,
      name: businesses.name,
      slug: businesses.slug,
      plan: businesses.plan,
      logoStoragePath: businesses.logoStoragePath,
      updatedAt: businesses.updatedAt,
      serviceId: services.id,
      serviceName: services.name,
      serviceSlug: services.slug,
      businessType: services.businessType,
      publicInquiryEnabled: services.publicInquiryEnabled,
      isDefault: services.isDefault,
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
    .limit(1);

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    plan: resolveDeploymentPlan(row.plan),
    logoStoragePath: row.logoStoragePath,
    updatedAt: row.updatedAt,
    serviceId: row.serviceId,
    serviceName: row.serviceName,
    serviceSlug: row.serviceSlug,
    businessType: normalizeBusinessType(row.businessType),
    publicInquiryEnabled: row.publicInquiryEnabled,
    isDefault: row.isDefault,
  };
}
