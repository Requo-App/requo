/**
 * Service removal and visibility: delete and public-state toggle.
 *
 * Extracted from `mutations-services-lifecycle.ts`.
 */
import "server-only";

import { and, asc, eq, isNull, ne } from "drizzle-orm";

import {
  hasLiveServiceSlot,
  lockServiceLimitEnforcement,
  resolveServicePlan,
} from "@/features/settings/service-limits";
import { db } from "@/lib/db/client";
import {
  activityLogs,
  analyticsEvents,
  inquiries,
  services,
  businesses,
} from "@/lib/db/schema";
import { newEntityId } from "@/lib/ids";

import { type TargetServiceInput, type ServiceMutationResult } from "./mutations-services-create";

type SetServicePublicStateInput = TargetServiceInput & {
  publicInquiryEnabled: boolean;
};

export async function deleteService({
  businessId,
  actorUserId,
  targetServiceId,
}: TargetServiceInput): Promise<ServiceMutationResult> {
  const [businessRows, targetFormRows, activeFormRows] = await Promise.all([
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
        archivedAt: services.archivedAt,
      })
      .from(services)
      .where(
        and(
          eq(services.businessId, businessId),
          eq(services.id, targetServiceId),
        ),
      )
      .limit(1),
    db
      .select({ id: services.id })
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

  // The business always needs one active service — it backs the shared
  // `/inquire/<business>` URL and the "public inquiry" indicator.
  if (!targetForm.archivedAt && activeFormRows.length <= 1) {
    return {
      ok: false,
      reason: "last-active",
    };
  }

  // Block deletion when the form still has linked inquiries.
  const [linkedInquiry] = await db
    .select({ id: inquiries.id })
    .from(inquiries)
    .where(eq(inquiries.serviceId, targetServiceId))
    .limit(1);

  if (linkedInquiry) {
    return {
      ok: false,
      reason: "has-inquiries",
    };
  }

  // The analytics foreign key is `ON DELETE SET NULL`, so deleting a service
  // that collected page views would silently drop that history from the
  // per-service report. Archive it instead.
  const [linkedAnalyticsEvent] = await db
    .select({ id: analyticsEvents.id })
    .from(analyticsEvents)
    .where(eq(analyticsEvents.serviceId, targetServiceId))
    .limit(1);

  if (linkedAnalyticsEvent) {
    return {
      ok: false,
      reason: "has-analytics",
    };
  }

  const now = new Date();

  const deleted = await db.transaction(async (tx) => {
    // If deleting the default form, promote another published active form to
    // default so the shared public URL keeps resolving.
    if (targetForm.isDefault) {
      const [nextDefault] = await tx
        .select({ id: services.id })
        .from(services)
        .where(
          and(
            eq(services.businessId, businessId),
            isNull(services.archivedAt),
            eq(services.publicInquiryEnabled, true),
            ne(services.id, targetServiceId),
          ),
        )
        .orderBy(asc(services.name))
        .limit(1);

      if (!nextDefault) {
        return false;
      }

      // Clear the outgoing default first: the database enforces at most one
      // default per business, so the two updates cannot overlap.
      await tx
        .update(services)
        .set({ isDefault: false, updatedAt: now })
        .where(
          and(
            eq(services.businessId, businessId),
            eq(services.id, targetServiceId),
          ),
        );

      await tx
        .update(services)
        .set({ isDefault: true, updatedAt: now })
        .where(eq(services.id, nextDefault.id));
    }

    await tx
      .delete(services)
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
      type: "business.inquiry_form_deleted",
      summary: `Service deleted: ${targetForm.slug}.`,
      metadata: {
        inquiryFormId: targetServiceId,
        inquiryFormSlug: targetForm.slug,
      },
      createdAt: now,
      updatedAt: now,
    });
    return true;
  });

  if (!deleted) {
    return { ok: false, reason: "invalid-target" };
  }

  return {
    ok: true,
    businessSlug: business.slug,
    serviceSlug: targetForm.slug,
  };
}

export async function setServicePublicState({
  businessId,
  actorUserId,
  targetServiceId,
  publicInquiryEnabled,
}: SetServicePublicStateInput): Promise<ServiceMutationResult> {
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
  ]);

  const business = businessRows[0];
  const targetForm = targetFormRows[0];

  if (!business || !targetForm) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  if (!publicInquiryEnabled && targetForm.isDefault) {
    return {
      ok: false,
      reason: "invalid-target",
    };
  }

  const plan = await resolveServicePlan(businessId);
  const now = new Date();
  let limitExceeded = false;

  await db.transaction(async (tx) => {
    await lockServiceLimitEnforcement(tx, businessId);

    if (
      publicInquiryEnabled &&
      !(await hasLiveServiceSlot(tx, businessId, plan, targetServiceId))
    ) {
      limitExceeded = true;
      return;
    }

    await tx
      .update(services)
      .set({
        publicInquiryEnabled,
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
      type: "business.inquiry_form_page_updated",
      summary: publicInquiryEnabled
        ? `Service published: ${targetForm.slug}.`
        : `Service unpublished: ${targetForm.slug}.`,
      metadata: {
        inquiryFormId: targetServiceId,
        inquiryFormSlug: targetForm.slug,
        publicInquiryEnabled,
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
