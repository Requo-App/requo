/** Inquiry editor service lookups: options list and editor service lists. */
/**
 * Inquiry detail slices (core, attachments, notes, activities, related
 * quotes), intake gaps, and editor service option lookups.
 */
import "server-only";

import {
  and,
  asc,
  desc,
  eq,
  isNull,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import {
  getNormalizedInquiryFormConfig,
  requireCriticalInquiryFields,
} from "@/features/inquiries/form-config";
import {
  getCriticalIntakeFieldLabelsForBusiness,
} from "@/features/businesses/intake-bindings";
import {
  getEffectiveInquiryStatus as effectiveInquiryStatus,
  getInquiryRecordState as inquiryRecordState,
} from "@/features/inquiries/status-sql";

export const getEffectiveInquiryStatus = effectiveInquiryStatus;
export const getInquiryRecordState = inquiryRecordState;
import {
  resolveInquiryFormConfigForPlan,
} from "@/features/inquiries/plan-rules";
import { normalizeBusinessType } from "@/features/inquiries/business-types";
import {
  getServiceCacheTags,
  getServicesCacheTags,
  getBusinessPackCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { getCachedEffectivePlanForBusiness } from "@/lib/billing/subscription-service";
import { db } from "@/lib/db/client";
import {
  services,
  } from "@/lib/db/schema";
import type {
  InquiryEditorService,
} from "@/features/inquiries/types";

export async function getServiceOptionsForBusiness(
  businessId: string,
) {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(
    ...getServicesCacheTags(businessId),
    ...getBusinessPackCacheTags(businessId),
  );

  return db
    .select({
      id: services.id,
      name: services.name,
      slug: services.slug,
      isDefault: services.isDefault,
      archivedAt: services.archivedAt,
    })
    .from(services)
    .where(eq(services.businessId, businessId))
    .orderBy(desc(services.isDefault), asc(services.name));
}

export async function getInquiryEditorServicesForBusiness(
  businessId: string,
): Promise<InquiryEditorService[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(
    ...getServicesCacheTags(businessId),
    ...getBusinessPackCacheTags(businessId),
  );

  const serviceRows = await db
    .select({
      id: services.id,
      name: services.name,
      slug: services.slug,
      businessType: services.businessType,
      isDefault: services.isDefault,
      publicInquiryEnabled: services.publicInquiryEnabled,
      inquiryFormConfig: services.inquiryFormConfig,
    })
    .from(services)
    .where(
      and(
        eq(services.businessId, businessId),
        isNull(services.archivedAt),
      ),
    )
    .orderBy(desc(services.isDefault), asc(services.name));

  // Same plan source as the public inquiry path — the authoritative
  // subscription, not the denormalized `businesses.plan` read cache.
  const effectivePlan = await getCachedEffectivePlanForBusiness(businessId);
  const businessType = normalizeBusinessType(serviceRows[0]?.businessType);
  const criticalLabels = await getCriticalIntakeFieldLabelsForBusiness({
    businessId,
    businessType,
  });

  return serviceRows.map((service) => {
    const businessType = normalizeBusinessType(service.businessType);

    return {
      id: service.id,
      name: service.name,
      slug: service.slug,
      businessType,
      isDefault: service.isDefault,
      publicInquiryEnabled: service.publicInquiryEnabled,
      inquiryFormConfig: requireCriticalInquiryFields(
        resolveInquiryFormConfigForPlan(
          getNormalizedInquiryFormConfig(service.inquiryFormConfig, {
            businessType,
          }),
          effectivePlan,
        ),
        criticalLabels,
      ),
    } satisfies InquiryEditorService;
  });
}

export async function getInquiryEditorServiceForBusiness({
  businessId,
  serviceSlug,
}: {
  businessId: string;
  serviceSlug: string;
}): Promise<InquiryEditorService | null> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(
    ...getServicesCacheTags(businessId),
    ...getServiceCacheTags(businessId, serviceSlug),
    ...getBusinessPackCacheTags(businessId),
  );

  const [service] = await db
    .select({
      id: services.id,
      name: services.name,
      slug: services.slug,
      businessType: services.businessType,
      isDefault: services.isDefault,
      publicInquiryEnabled: services.publicInquiryEnabled,
      inquiryFormConfig: services.inquiryFormConfig,
    })
    .from(services)
    .where(
      and(
        eq(services.businessId, businessId),
        eq(services.slug, serviceSlug),
        isNull(services.archivedAt),
      ),
    )
    .limit(1);

  if (!service) {
    return null;
  }

  const businessType = normalizeBusinessType(service.businessType);

  // Same plan source as the public inquiry path — the authoritative
  // subscription, not the denormalized `businesses.plan` read cache.
  const effectivePlan = await getCachedEffectivePlanForBusiness(businessId);
  const criticalLabels = await getCriticalIntakeFieldLabelsForBusiness({
    businessId,
    businessType,
  });

  return {
    id: service.id,
    name: service.name,
    slug: service.slug,
    businessType,
    isDefault: service.isDefault,
    publicInquiryEnabled: service.publicInquiryEnabled,
    inquiryFormConfig: requireCriticalInquiryFields(
      resolveInquiryFormConfigForPlan(
        getNormalizedInquiryFormConfig(service.inquiryFormConfig, {
          businessType,
        }),
        effectivePlan,
      ),
      criticalLabels,
    ),
  } satisfies InquiryEditorService;
}

