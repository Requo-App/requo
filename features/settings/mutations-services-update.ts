/**
 * Service settings updates and preset application.
 *
 * Extracted from `mutations-services-crud.ts`.
 */
import "server-only";

import { and, eq, isNull } from "drizzle-orm";

import {
  normalizeBusinessType,
} from "@/features/inquiries/business-types";
import {
  createInquiryFormConfigDefaults,
  getNormalizedInquiryFormConfig,
} from "@/features/inquiries/form-config";
import {
  createInquiryPageConfigDefaults,
} from "@/features/inquiries/page-config";
import type {
  ServicePresetInput,
  ServiceSettingsInput,
} from "@/features/settings/schemas";
import {
  resolveServicePlan,
} from "@/features/settings/service-limits";
import { resolveInquiryFormConfigForPlan } from "@/features/inquiries/plan-rules";
import { db } from "@/lib/db/client";
import {
  activityLogs,
  services,
  businesses,
} from "@/lib/db/schema";
import { newEntityId } from "@/lib/ids";

import { type UpdateBusinessSettingsResult } from "./mutations-business";

type UpdateServiceInput = {
  businessId: string;
  actorUserId: string;
  /** The service slug the action was bound to — the lookup key. */
  serviceSlug: string;
  values: ServiceSettingsInput;
};

type ApplyServicePresetInput = {
  businessId: string;
  actorUserId: string;
  /** The service slug the action was bound to — the lookup key. */
  serviceSlug: string;
  values: ServicePresetInput;
};

type UpdateServiceSettingsResult =
  | {
      ok: true;
      previousSlug: string;
      nextSlug: string;
      previousServiceSlug: string;
      nextServiceSlug: string;
    }
  | { ok: false; reason: "not-found" | "slug-taken" };

export async function updateServiceSettings({
  businessId,
  actorUserId,
  serviceSlug,
  values,
}: UpdateServiceInput): Promise<UpdateServiceSettingsResult> {
  const [currentBusiness, currentForm] = await Promise.all([
    db
      .select({
        id: businesses.id,
        slug: businesses.slug,
      })
      .from(businesses)
      .where(eq(businesses.id, businessId))
      .limit(1),
    db
      .select({
        id: services.id,
        slug: services.slug,
        businessType: services.businessType,
      })
      .from(services)
      .where(
        and(
          eq(services.businessId, businessId),
          eq(services.slug, serviceSlug),
          isNull(services.archivedAt),
        ),
      )
      .limit(1),
  ]);

  const business = currentBusiness[0];
  const form = currentForm[0];

  if (!business || !form) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  const now = new Date();
  const plan = await resolveServicePlan(businessId);
  const normalizedInquiryFormConfig = getNormalizedInquiryFormConfig(
    values.inquiryFormConfig,
    {
      businessType: normalizeBusinessType(form.businessType),
    },
  );
  // Apply the plan's custom-field allowance at write time so a crafted
  // request cannot persist fields the plan does not include. The render path
  // applies the same rule, so stored and rendered state stay in sync.
  const inquiryFormConfig = resolveInquiryFormConfigForPlan(
    normalizedInquiryFormConfig,
    plan,
  );
  const droppedCustomFieldCount =
    normalizedInquiryFormConfig.projectFields.length -
    inquiryFormConfig.projectFields.length;

  await db.transaction(async (tx) => {
    await tx
      .update(services)
      .set({
        inquiryFormConfig,
        updatedAt: now,
      })
      .where(
        and(
          eq(services.businessId, businessId),
          eq(services.id, form.id),
        ),
      );

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      actorUserId,
      type: "business.inquiry_form_updated",
      summary: `Service updated for ${form.slug}.`,
      metadata: {
        inquiryFormId: form.id,
        inquiryFormSlug: form.slug,
        businessType: normalizeBusinessType(form.businessType),
        projectFieldCount: inquiryFormConfig.projectFields.length,
        droppedCustomFieldCount,
      },
      createdAt: now,
      updatedAt: now,
    });
  });

  return {
    ok: true,
    previousSlug: business.slug,
    nextSlug: business.slug,
    previousServiceSlug: form.slug,
    nextServiceSlug: form.slug,
  };
}

export async function applyServicePreset({
  businessId,
  actorUserId,
  serviceSlug,
  values,
}: ApplyServicePresetInput): Promise<UpdateBusinessSettingsResult> {
  const [currentBusiness, currentForm] = await Promise.all([
    db
      .select({
        id: businesses.id,
        slug: businesses.slug,
        name: businesses.name,
        shortDescription: businesses.shortDescription,
        inquiryHeadline: businesses.inquiryHeadline,
      })
      .from(businesses)
      .where(eq(businesses.id, businessId))
      .limit(1),
    db
      .select({
        id: services.id,
        slug: services.slug,
        name: services.name,
        publicInquiryEnabled: services.publicInquiryEnabled,
      })
      .from(services)
      .where(
        and(
          eq(services.businessId, businessId),
          eq(services.slug, serviceSlug),
          isNull(services.archivedAt),
        ),
      )
      .limit(1),
  ]);

  const business = currentBusiness[0];
  const form = currentForm[0];

  if (!business || !form) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(services)
      .set({
        businessType: values.businessType,
        inquiryFormConfig: createInquiryFormConfigDefaults({
          businessType: values.businessType,
        }),
        inquiryPageConfig: {
          ...createInquiryPageConfigDefaults({
            businessName: business.name,
            businessShortDescription: business.shortDescription,
            legacyInquiryHeadline: business.inquiryHeadline,
            businessType: values.businessType,
          }),
          formTitle: form.name,
        },
        publicInquiryEnabled: form.publicInquiryEnabled,
        updatedAt: now,
      })
      .where(
        and(
          eq(services.businessId, businessId),
          eq(services.id, form.id),
        ),
      );

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      actorUserId,
      type: "business.inquiry_form_preset_applied",
      summary: `Inquiry preset applied to ${form.slug}.`,
      metadata: {
        inquiryFormId: form.id,
        inquiryFormSlug: form.slug,
        businessType: values.businessType,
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
