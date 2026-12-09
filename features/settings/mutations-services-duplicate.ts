/**
 * Service duplication: copy an existing service (including its form
 * config) under a fresh slug and a "copy" name.
 */
import "server-only";

import { and, eq, isNull } from "drizzle-orm";

import {
  normalizeBusinessType,
} from "@/features/inquiries/business-types";
import {
  getNormalizedInquiryFormConfig,
} from "@/features/inquiries/form-config";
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
import { newEntityId } from "@/lib/ids";

import { getAvailableServiceSlug } from "./mutations-services-create";
import type { ServiceMutationResult, TargetServiceInput } from "./mutations-services-create";

function createDuplicateServiceName(name: string) {
  const nextName = `${name} copy`.trim();

  return nextName.slice(0, 80).trim() || name;
}

export async function duplicateService({
  businessId,
  actorUserId,
  targetServiceId,
}: TargetServiceInput): Promise<ServiceMutationResult> {
  const [businessRows, sourceFormRows] = await Promise.all([
    db
      .select({
        id: businesses.id,
        slug: businesses.slug,
        plan: businesses.plan,
      })
      .from(businesses)
      .where(eq(businesses.id, businessId))
      .limit(1),
    db
      .select({
        id: services.id,
        name: services.name,
        businessType: services.businessType,
        publicInquiryEnabled: services.publicInquiryEnabled,
        inquiryFormConfig: services.inquiryFormConfig,
        inquiryPageConfig: services.inquiryPageConfig,
      })
      .from(services)
      .where(
        and(
          eq(services.businessId, businessId),
          eq(services.id, targetServiceId),
          isNull(services.archivedAt),
        ),
      )
      .limit(1),
  ]);

  const business = businessRows[0];
  const sourceForm = sourceFormRows[0];

  if (!business || !sourceForm) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  const now = new Date();
  const nextName = createDuplicateServiceName(sourceForm.name);
  const serviceId = newEntityId();
  const sourceFormBusinessType = normalizeBusinessType(sourceForm.businessType);
  const sourceInquiryFormConfig = getNormalizedInquiryFormConfig(
    sourceForm.inquiryFormConfig,
    {
      businessType: sourceFormBusinessType,
    },
  );
  const plan = await resolveServicePlan(businessId);
  let limitExceeded = false;
  let serviceSlug = "";

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidateSlug = await getAvailableServiceSlug({
      businessId,
      baseSlug: nextName,
    });

    try {
      await db.transaction(async (tx) => {
        await lockServiceLimitEnforcement(tx, businessId);

        if (
          sourceForm.publicInquiryEnabled &&
          !(await hasLiveServiceSlot(tx, businessId, plan))
        ) {
          limitExceeded = true;
          return;
        }

        await tx.insert(services).values({
          id: serviceId,
          businessId,
          name: nextName,
          slug: candidateSlug,
          businessType: sourceFormBusinessType,
          isDefault: false,
          publicInquiryEnabled: sourceForm.publicInquiryEnabled,
          inquiryFormConfig: sourceInquiryFormConfig,
          inquiryPageConfig: {
            ...sourceForm.inquiryPageConfig,
            formTitle: nextName,
          },
          createdAt: now,
          updatedAt: now,
        });

        await tx.insert(activityLogs).values({
          id: newEntityId(),
          businessId,
          actorUserId,
          type: "business.inquiry_form_duplicated",
          summary: `Service duplicated: ${nextName}.`,
          metadata: {
            inquiryFormId: serviceId,
            inquiryFormSlug: candidateSlug,
            sourceInquiryFormId: targetServiceId,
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
