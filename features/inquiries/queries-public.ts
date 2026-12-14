/**
 * Public inquiry entry points: business resolution by slug/service slug,
 * cached per surface, plus the public sitemap listing.
 */
import "server-only";

import {
  and,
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
import { getNormalizedInquiryPageConfig } from "@/features/inquiries/page-config";
import {
  resolveInquiryFormConfigForPlan,
  resolveInquiryPageConfigForPlan,
} from "@/features/inquiries/plan-rules";
import { normalizeBusinessType } from "@/features/inquiries/business-types";
import { getBusinessPublicInquiryUrl } from "@/features/settings/utils";
import { isInquirySitemapSlugExcluded } from "@/lib/seo/inquiry-slugs";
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
  businesses,
  } from "@/lib/db/schema";
import type {
  PublicInquiryBusiness,
} from "@/features/inquiries/types";

export async function getPublicInquiryBusinessBySlug(
  slug: string,
): Promise<PublicInquiryBusiness | null> {
  return getCachedPublicInquiryBusinessBySlug(slug);
}

async function getCachedPublicInquiryBusinessBySlug(
  slug: string,
): Promise<PublicInquiryBusiness | null> {
  "use cache";

  cacheLife(hotBusinessCacheLife);

  const business = await getInquiryBusinessBySlug({
    slug,
    includeDisabled: false,
  });

  if (business) {
    cacheTag(
      ...getServicesCacheTags(business.id),
      ...getServiceCacheTags(business.id, business.form.slug),
      ...getBusinessPackCacheTags(business.id),
    );
  }

  return business;
}

async function getInquiryBusinessBySlug({
  slug,
  includeDisabled,
}: {
  slug: string;
  includeDisabled: boolean;
}): Promise<PublicInquiryBusiness | null> {
  const [business] = await db
    .select({
      id: businesses.id,
      name: businesses.name,
      slug: businesses.slug,
      businessType: businesses.businessType,
      shortDescription: businesses.shortDescription,
      logoStoragePath: businesses.logoStoragePath,
      updatedAt: businesses.updatedAt,
      inquiryHeadline: businesses.inquiryHeadline,
      serviceId: services.id,
      serviceName: services.name,
      serviceSlug: services.slug,
      formBusinessType: services.businessType,
      formIsDefault: services.isDefault,
      formPublicInquiryEnabled: services.publicInquiryEnabled,
      businessPublicInquiryEnabled: businesses.publicInquiryEnabled,
      inquiryFormConfig: services.inquiryFormConfig,
      inquiryPageConfig: services.inquiryPageConfig,
    })
    .from(businesses)
    .innerJoin(
      services,
      and(
        eq(services.businessId, businesses.id),
        eq(services.isDefault, true),
        isNull(services.archivedAt),
      ),
    )
    .where(
      and(
        eq(businesses.slug, slug),
        isNull(businesses.deletedAt),
        isNull(businesses.deletedAt),
        includeDisabled
          ? undefined
          : and(isNull(businesses.archivedAt), isNull(businesses.lockedAt)),
      ),
    )
    .limit(1);

  if (
    !business ||
    (!includeDisabled &&
      (!business.formPublicInquiryEnabled ||
        !business.businessPublicInquiryEnabled))
  ) {
    return null;
  }

  const formBusinessType = normalizeBusinessType(business.formBusinessType);

  // The plan gates the form config, the page config, and the upload limit.
  // It must come from the authoritative subscription, not the denormalized
  // `businesses.plan` read cache: the submit action resolves the same
  // effective plan, and a mismatch would silently drop the answers a
  // visitor gave to fields the render path showed but the action dropped.
  const effectivePlan = await getCachedEffectivePlanForBusiness(business.id);

  const normalizedFormConfig = getNormalizedInquiryFormConfig(
    business.inquiryFormConfig,
    {
      businessType: formBusinessType,
    },
  );
  const criticalLabels = await getCriticalIntakeFieldLabelsForBusiness({
    businessId: business.id,
    businessType: formBusinessType,
  });
  const inquiryFormConfig = requireCriticalInquiryFields(
    resolveInquiryFormConfigForPlan(normalizedFormConfig, effectivePlan),
    criticalLabels,
  );
  const inquiryPageConfig = getNormalizedInquiryPageConfig(
    business.inquiryPageConfig,
    {
      businessName: business.name,
      businessShortDescription: business.shortDescription,
      legacyInquiryHeadline: business.inquiryHeadline,
      businessType: formBusinessType,
    },
  );

  return {
    id: business.id,
    name: business.name,
    slug: business.slug,
    plan: effectivePlan,
    businessType: formBusinessType,
    shortDescription: business.shortDescription,
    logoUrl: business.logoStoragePath
      ? `/api/public/businesses/${business.slug}/logo?v=${business.updatedAt.getTime()}`
      : null,
    form: {
      id: business.serviceId,
      name: business.serviceName,
      slug: business.serviceSlug,
      businessType: formBusinessType,
      isDefault: business.formIsDefault,
      publicInquiryEnabled: business.formPublicInquiryEnabled,
    },
    inquiryFormConfig,
    inquiryPageConfig: resolveInquiryPageConfigForPlan(
      inquiryPageConfig,
      effectivePlan,
    ),
  };
}

export async function getPublicInquiryBusinessByServiceSlug({
  businessSlug,
  serviceSlug,
}: {
  businessSlug: string;
  serviceSlug: string;
}): Promise<PublicInquiryBusiness | null> {
  return getCachedPublicInquiryBusinessByServiceSlug({
    businessSlug,
    serviceSlug,
  });
}

async function getCachedPublicInquiryBusinessByServiceSlug({
  businessSlug,
  serviceSlug,
}: {
  businessSlug: string;
  serviceSlug: string;
}): Promise<PublicInquiryBusiness | null> {
  "use cache";

  cacheLife(hotBusinessCacheLife);

  const business = await getInquiryBusinessByServiceSlug({
    businessSlug,
    serviceSlug,
    includeDisabled: false,
  });

  if (business) {
    cacheTag(
      ...getServicesCacheTags(business.id),
      ...getServiceCacheTags(business.id, business.form.slug),
      ...getBusinessPackCacheTags(business.id),
    );
  }

  return business;
}

export async function getInquiryBusinessPreviewByServiceSlug({
  businessSlug,
  serviceSlug,
}: {
  businessSlug: string;
  serviceSlug: string;
}): Promise<PublicInquiryBusiness | null> {
  return getCachedInquiryBusinessPreviewByServiceSlug({
    businessSlug,
    serviceSlug,
  });
}

async function getCachedInquiryBusinessPreviewByServiceSlug({
  businessSlug,
  serviceSlug,
}: {
  businessSlug: string;
  serviceSlug: string;
}): Promise<PublicInquiryBusiness | null> {
  "use cache";

  cacheLife(hotBusinessCacheLife);

  const business = await getInquiryBusinessByServiceSlug({
    businessSlug,
    serviceSlug,
    includeDisabled: true,
  });

  if (business) {
    cacheTag(
      ...getServicesCacheTags(business.id),
      ...getServiceCacheTags(business.id, business.form.slug),
      ...getBusinessPackCacheTags(business.id),
    );
  }

  return business;
}

async function getInquiryBusinessByServiceSlug({
  businessSlug,
  serviceSlug,
  includeDisabled,
}: {
  businessSlug: string;
  serviceSlug: string;
  includeDisabled: boolean;
}): Promise<PublicInquiryBusiness | null> {
  const [business] = await db
    .select({
      id: businesses.id,
      name: businesses.name,
      slug: businesses.slug,
      businessType: businesses.businessType,
      shortDescription: businesses.shortDescription,
      logoStoragePath: businesses.logoStoragePath,
      updatedAt: businesses.updatedAt,
      inquiryHeadline: businesses.inquiryHeadline,
      serviceId: services.id,
      serviceName: services.name,
      serviceSlug: services.slug,
      formBusinessType: services.businessType,
      formIsDefault: services.isDefault,
      formPublicInquiryEnabled: services.publicInquiryEnabled,
      businessPublicInquiryEnabled: businesses.publicInquiryEnabled,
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
    .where(
      and(
        eq(businesses.slug, businessSlug),
        isNull(businesses.deletedAt),
        isNull(businesses.deletedAt),
        includeDisabled
          ? undefined
          : and(isNull(businesses.archivedAt), isNull(businesses.lockedAt)),
      ),
    )
    .limit(1);

  if (
    !business ||
    (!includeDisabled &&
      (!business.formPublicInquiryEnabled ||
        !business.businessPublicInquiryEnabled))
  ) {
    return null;
  }

  const formBusinessType = normalizeBusinessType(business.formBusinessType);

  // The plan gates the form config, the page config, and the upload limit.
  // It must come from the authoritative subscription, not the denormalized
  // `businesses.plan` read cache: the submit action resolves the same
  // effective plan, and a mismatch would silently drop the answers a
  // visitor gave to fields the render path showed but the action dropped.
  const effectivePlan = await getCachedEffectivePlanForBusiness(business.id);

  const normalizedFormConfig = getNormalizedInquiryFormConfig(
    business.inquiryFormConfig,
    {
      businessType: formBusinessType,
    },
  );
  const criticalLabels = await getCriticalIntakeFieldLabelsForBusiness({
    businessId: business.id,
    businessType: formBusinessType,
  });
  const inquiryFormConfig = requireCriticalInquiryFields(
    resolveInquiryFormConfigForPlan(normalizedFormConfig, effectivePlan),
    criticalLabels,
  );
  const inquiryPageConfig = getNormalizedInquiryPageConfig(
    business.inquiryPageConfig,
    {
      businessName: business.name,
      businessShortDescription: business.shortDescription,
      legacyInquiryHeadline: business.inquiryHeadline,
      businessType: formBusinessType,
    },
  );

  return {
    id: business.id,
    name: business.name,
    slug: business.slug,
    plan: effectivePlan,
    businessType: formBusinessType,
    shortDescription: business.shortDescription,
    logoUrl: business.logoStoragePath
      ? `/api/public/businesses/${business.slug}/logo?v=${business.updatedAt.getTime()}`
      : null,
    form: {
      id: business.serviceId,
      name: business.serviceName,
      slug: business.serviceSlug,
      businessType: formBusinessType,
      isDefault: business.formIsDefault,
      publicInquiryEnabled: business.formPublicInquiryEnabled,
    },
    inquiryFormConfig,
    inquiryPageConfig: resolveInquiryPageConfigForPlan(
      inquiryPageConfig,
      effectivePlan,
    ),
  };
}

export async function getPublicBusinessLogoAssetBySlug(slug: string) {
  const [business] = await db
    .select({
      logoStoragePath: businesses.logoStoragePath,
      logoContentType: businesses.logoContentType,
    })
    .from(businesses)
    .where(
      and(
        eq(businesses.slug, slug),
        isNull(businesses.deletedAt),
        isNull(businesses.archivedAt),
        isNull(businesses.lockedAt),
        isNull(businesses.deletedAt),
      ),
    )
    .limit(1);

  return business ?? null;
}

export type PublicInquirySitemapEntry = {
  lastModified: Date;
  pathname: string;
};

/**
 * Indexable public inquiry URLs for sitemap.xml (mirrors public page visibility).
 *
 * Filters internal/test slugs so placeholder forms never waste crawl budget.
 */
export async function listPublicInquirySitemapEntries(): Promise<
  PublicInquirySitemapEntry[]
> {
  const rows = await db
    .select({
      businessSlug: businesses.slug,
      formIsDefault: services.isDefault,
      serviceSlug: services.slug,
      businessUpdatedAt: businesses.updatedAt,
      formUpdatedAt: services.updatedAt,
    })
    .from(businesses)
    .innerJoin(
      services,
      and(
        eq(services.businessId, businesses.id),
        eq(services.publicInquiryEnabled, true),
        isNull(services.archivedAt),
      ),
    )
    .where(
      and(
        isNull(businesses.deletedAt),
        isNull(businesses.archivedAt),
        isNull(businesses.lockedAt),
      ),
    );

  return rows
    .filter((row) => !isInquirySitemapSlugExcluded(row.businessSlug))
    .map((row) => ({
      lastModified:
        row.formUpdatedAt.getTime() >= row.businessUpdatedAt.getTime()
          ? row.formUpdatedAt
          : row.businessUpdatedAt,
      pathname: getBusinessPublicInquiryUrl(
        row.businessSlug,
        row.formIsDefault ? undefined : row.serviceSlug,
      ),
    }));
}

