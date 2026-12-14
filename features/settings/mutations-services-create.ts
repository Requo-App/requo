/**
 * Service creation and duplication: slug allocation, duplicate naming, and seed values.
 *
 * Extracted from `mutations-services-crud.ts`.
 */
import "server-only";

import { and, eq, ne } from "drizzle-orm";

import {
  type BusinessType,
} from "@/features/inquiries/business-types";
import { normalizeServiceSlug } from "@/features/inquiries/service-presets";
import {
  createInquiryFormConfigDefaults,
} from "@/features/inquiries/form-config";
import {
  createInquiryPageConfigDefaults,
} from "@/features/inquiries/page-config";
import type {
  ServiceCreateInput,
} from "@/features/settings/schemas";
import {
  hasLiveServiceSlot,
  isUniqueViolation,
  lockServiceLimitEnforcement,
  resolveServicePlan,
} from "@/features/settings/service-limits";
import { db } from "@/lib/db/client";
import {
  activityLogs,
  services,
  businesses,
} from "@/lib/db/schema";
import { appendRandomSlugSuffix } from "@/lib/slugs";
import { newEntityId } from "@/lib/ids";

type CreateServiceInput = {
  businessId: string;
  actorUserId: string;
  values: ServiceCreateInput & {
    /** Starter template the new service inherits from its business. */
    businessType: BusinessType;
  };
};

export type TargetServiceInput = {
  businessId: string;
  actorUserId: string;
  targetServiceId: string;
};

export type ServiceMutationResult =
  | { ok: true; businessSlug: string; serviceSlug: string }
  | {
      ok: false;
      reason:
        | "not-found"
        | "invalid-target"
        | "last-active"
        | "has-inquiries"
        | "has-analytics"
        | "live-form-limit";
    };

/**
 * Picks a slug that is free within the business. The lookup is a best-effort
 * reservation only — the `(business_id, slug)` unique index is the real
 * guarantee, so callers must retry with a fresh candidate on a unique
 * violation.
 */
export async function getAvailableServiceSlug({
  businessId,
  baseSlug,
  excludeServiceId,
}: {
  businessId: string;
  baseSlug: string;
  excludeServiceId?: string;
}) {
  const normalizedBaseSlug = normalizeServiceSlug(baseSlug);
  let candidate = normalizedBaseSlug;

  while (true) {
    const conditions = [
      eq(services.businessId, businessId),
      eq(services.slug, candidate),
    ];

    if (excludeServiceId) {
      conditions.push(ne(services.id, excludeServiceId));
    }

    const [existingForm] = await db
      .select({ id: services.id })
      .from(services)
      .where(and(...conditions))
      .limit(1);

    if (!existingForm) {
      return candidate;
    }

    candidate = appendRandomSlugSuffix(normalizedBaseSlug, {
      fallback: "inquiry",
    });
  }
}

function createServiceSeedValues({
  businessType,
  name,
  businessName,
  businessShortDescription,
}: {
  businessType: BusinessType;
  name: string;
  businessName: string;
  businessShortDescription?: string | null;
}) {
  const inquiryFormConfig = createInquiryFormConfigDefaults({
    businessType,
  });
  const inquiryPageConfig = createInquiryPageConfigDefaults({
    businessName,
    businessShortDescription,
    businessType,
  });

  return {
    name,
    businessType,
    publicInquiryEnabled: true,
    inquiryFormConfig,
    inquiryPageConfig: {
      ...inquiryPageConfig,
      formTitle: name,
    },
  };
}

export async function createService({
  businessId,
  actorUserId,
  values,
}: CreateServiceInput): Promise<ServiceMutationResult> {
  const [business] = await db
    .select({
      id: businesses.id,
      slug: businesses.slug,
      name: businesses.name,
      shortDescription: businesses.shortDescription,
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
  const serviceId = newEntityId();
  const formSeed = createServiceSeedValues({
    businessType: values.businessType,
    name: values.name,
    businessName: business.name,
    businessShortDescription: business.shortDescription,
  });
  const plan = await resolveServicePlan(businessId);
  let limitExceeded = false;
  let serviceSlug = "";

  // The slug lookup is a best-effort reservation; the unique index is the
  // arbiter, so a lost race retries with a fresh candidate.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidateSlug = await getAvailableServiceSlug({
      businessId,
      baseSlug: values.name,
    });

    try {
      await db.transaction(async (tx) => {
        await lockServiceLimitEnforcement(tx, businessId);

        if (!(await hasLiveServiceSlot(tx, businessId, plan))) {
          limitExceeded = true;
          return;
        }

        await tx.insert(services).values({
          id: serviceId,
          businessId,
          name: formSeed.name,
          slug: candidateSlug,
          businessType: formSeed.businessType,
          isDefault: false,
          publicInquiryEnabled: formSeed.publicInquiryEnabled,
          inquiryFormConfig: formSeed.inquiryFormConfig,
          inquiryPageConfig: formSeed.inquiryPageConfig,
          createdAt: now,
          updatedAt: now,
        });

        await tx.insert(activityLogs).values({
          id: newEntityId(),
          businessId,
          actorUserId,
          type: "business.inquiry_form_created",
          summary: `Service created: ${formSeed.name}.`,
          metadata: {
            inquiryFormId: serviceId,
            inquiryFormSlug: candidateSlug,
            businessType: formSeed.businessType,
          },
          createdAt: now,
          updatedAt: now,
        });
      });

      serviceSlug = candidateSlug;
      break;
    } catch (error) {
      if (isUniqueViolation(error)) {
        continue;
      }

      throw error;
    }
  }

  if (limitExceeded) {
    return {
      ok: false,
      reason: "live-form-limit",
    };
  }

  if (!serviceSlug) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  return {
    ok: true,
    businessSlug: business.slug,
    serviceSlug,
  };
}

