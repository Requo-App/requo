/** Services settings list query. */
import "server-only";

import { asc, desc, eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { normalizeBusinessType } from "@/features/inquiries/business-types";
import type {
  ServicesSettingsView,
} from "@/features/settings/types";
import {
  getServicesCacheTags,
  settingsBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { db } from "@/lib/db/client";
import { inquiries, services, businesses } from "@/lib/db/schema";

export async function getServicesSettingsForBusiness(
  businessId: string,
): Promise<ServicesSettingsView | null> {
  "use cache";

  cacheLife(settingsBusinessCacheLife);
  cacheTag(...getServicesCacheTags(businessId));

  const submittedInquiryCountSelection = sql<number>`(
    select count(*)::int
    from ${inquiries}
    where ${inquiries.serviceId} = ${services.id}
  )`;

  const [business, serviceRows] = await Promise.all([
    db
      .select({
        id: businesses.id,
        name: businesses.name,
        slug: businesses.slug,
        businessType: businesses.businessType,
      })
      .from(businesses)
      .where(eq(businesses.id, businessId))
      .limit(1),
    db
      .select({
        id: services.id,
        name: services.name,
        slug: services.slug,
        businessType: services.businessType,
        isDefault: services.isDefault,
        publicInquiryEnabled: services.publicInquiryEnabled,
        archivedAt: services.archivedAt,
        createdAt: services.createdAt,
        updatedAt: services.updatedAt,
        submittedInquiryCount: submittedInquiryCountSelection,
      })
      .from(services)
      .where(eq(services.businessId, businessId))
      .orderBy(
        desc(services.isDefault),
        asc(services.archivedAt),
        asc(services.name),
      ),
  ]);

  const businessRow = business[0];

  if (!businessRow) {
    return null;
  }

  const businessType = normalizeBusinessType(businessRow.businessType);

  return {
    id: businessRow.id,
    name: businessRow.name,
    slug: businessRow.slug,
    businessType,
    services: serviceRows.map((service) => {
      return {
        id: service.id,
        name: service.name,
        slug: service.slug,
        businessType: normalizeBusinessType(service.businessType),
        isDefault: service.isDefault,
        publicInquiryEnabled: service.publicInquiryEnabled,
        archivedAt: service.archivedAt,
        createdAt: service.createdAt,
        updatedAt: service.updatedAt,
        submittedInquiryCount: service.submittedInquiryCount,
      };
    }),
  };
}
