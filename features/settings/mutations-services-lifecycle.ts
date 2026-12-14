/**
 * Service lifecycle mutations: set default, archive, unarchive.
 *
 * Extracted from `mutations-services-lifecycle.ts`.
 */
import "server-only";

import { and, eq, isNull } from "drizzle-orm";

import {
  hasLiveServiceSlot,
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

import { type TargetServiceInput, type ServiceMutationResult } from "./mutations-services-create";

export async function setDefaultService({
  businessId,
  actorUserId,
  targetServiceId,
}: TargetServiceInput): Promise<ServiceMutationResult> {
  const [businessRows, targetFormRows] = await Promise.all([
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
        publicInquiryEnabled: services.publicInquiryEnabled,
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
  const targetForm = targetFormRows[0];

  if (!business || !targetForm) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  // The default service backs the shared `/inquire/<business>` URL, so it has
  // to be published.
  if (!targetForm.publicInquiryEnabled) {
    return {
      ok: false,
      reason: "invalid-target",
    };
  }

  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(services)
      .set({
        isDefault: false,
        updatedAt: now,
      })
      .where(eq(services.businessId, businessId));

    await tx
      .update(services)
      .set({
        isDefault: true,
        updatedAt: now,
      })
      .where(
        and(
          eq(services.businessId, businessId),
          eq(services.id, targetServiceId),
        ),
      );

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      actorUserId,
      type: "business.inquiry_form_default_changed",
      summary: `Default service set to ${targetForm.slug}.`,
      metadata: {
        inquiryFormId: targetServiceId,
        inquiryFormSlug: targetForm.slug,
      },
      createdAt: now,
      updatedAt: now,
    });
  });

  return {
    ok: true,
    businessSlug: business.slug,
    serviceSlug: targetForm.slug,
  };
}

export async function archiveService({
  businessId,
  actorUserId,
  targetServiceId,
}: TargetServiceInput): Promise<ServiceMutationResult> {
  const [businessRows, targetFormRows, activeForms] = await Promise.all([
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
        isDefault: services.isDefault,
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
  ]);

  const business = businessRows[0];
  const targetForm = targetFormRows[0];

  if (!business || !targetForm) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  if (targetForm.isDefault) {
    return {
      ok: false,
      reason: "invalid-target",
    };
  }

  if (activeForms.length <= 1) {
    return {
      ok: false,
      reason: "last-active",
    };
  }

  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(services)
      .set({
        archivedAt: now,
        isDefault: false,
        updatedAt: now,
      })
      .where(
        and(
          eq(services.businessId, businessId),
          eq(services.id, targetServiceId),
        ),
      );

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      actorUserId,
      type: "business.inquiry_form_archived",
      summary: `Service archived: ${targetForm.slug}.`,
      metadata: {
        inquiryFormId: targetServiceId,
        inquiryFormSlug: targetForm.slug,
      },
      createdAt: now,
      updatedAt: now,
    });
  });

  return {
    ok: true,
    businessSlug: business.slug,
    serviceSlug: targetForm.slug,
  };
}

export async function unarchiveService({
  businessId,
  actorUserId,
  targetServiceId,
}: TargetServiceInput): Promise<ServiceMutationResult> {
  const [businessRows, targetFormRows] = await Promise.all([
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
        slug: services.slug,
        publicInquiryEnabled: services.publicInquiryEnabled,
      })
      .from(services)
      .where(
        and(
          eq(services.businessId, businessId),
          eq(services.id, targetServiceId),
        ),
      )
      .limit(1),
  ]);

  const business = businessRows[0];
  const targetForm = targetFormRows[0];

  if (!business || !targetForm) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  const plan = await resolveServicePlan(businessId);
  const now = new Date();
  let limitExceeded = false;

  await db.transaction(async (tx) => {
    await lockServiceLimitEnforcement(tx, businessId);

    if (
      targetForm.publicInquiryEnabled &&
      !(await hasLiveServiceSlot(tx, businessId, plan))
    ) {
      limitExceeded = true;
      return;
    }

    await tx
      .update(services)
      .set({
        archivedAt: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(services.businessId, businessId),
          eq(services.id, targetServiceId),
        ),
      );

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      actorUserId,
      type: "business.inquiry_form_updated",
      summary: `Service unarchived: ${targetForm.slug}.`,
      metadata: {
        inquiryFormId: targetServiceId,
        inquiryFormSlug: targetForm.slug,
      },
      createdAt: now,
      updatedAt: now,
    });
  });

  if (limitExceeded) {
    return {
      ok: false,
      reason: "live-form-limit",
    };
  }

  return {
    ok: true,
    businessSlug: business.slug,
    serviceSlug: targetForm.slug,
  };
}
