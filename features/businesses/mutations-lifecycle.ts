/** Business lifecycle mutations: archive, unarchive, restore, permanent deletion. */
import "server-only";

import { and, eq } from "drizzle-orm";

import { writeAuditLog } from "@/features/audit/mutations";
import type { BusinessRecordState } from "@/features/businesses/lifecycle";
import { newEntityId } from "@/lib/ids";
import { db } from "@/lib/db/client";
import {
  activityLogs,
  businessMembers,
  businesses,
  } from "@/lib/db/schema";

type BusinessLifecycleMutationInput = {
  businessId: string;
  actorUserId: string;
};

type BusinessLifecycleResult =
  | {
      ok: true;
      businessSlug: string;
      nextState: BusinessRecordState;
    }
  | {
      ok: false;
      reason:
        | "not-found"
        | "confirmation-mismatch"
        | "already-active"
        | "already-archived"
        | "already-trash"
        | "trash-required"
        | "last-active";
    };

async function requireOwnerLifecycleMembership(
  businessId: string,
  actorUserId: string,
): Promise<boolean> {
  const [membership] = await db
    .select({ id: businessMembers.id })
    .from(businessMembers)
    .where(
      and(
        eq(businessMembers.businessId, businessId),
        eq(businessMembers.userId, actorUserId),
        eq(businessMembers.role, "owner"),
      ),
    )
    .limit(1);

  return Boolean(membership);
}

async function getBusinessLifecycleTarget(businessId: string) {
  const [business] = await db
    .select({
      id: businesses.id,
      name: businesses.name,
      slug: businesses.slug,
      businessId: businesses.id,
      businessSlug: businesses.slug,
      archivedAt: businesses.archivedAt,
      deletedAt: businesses.deletedAt,
    })
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .limit(1);

  return business ?? null;
}

export async function archiveBusiness({
  businessId,
  actorUserId,
}: BusinessLifecycleMutationInput): Promise<BusinessLifecycleResult> {
  if (!(await requireOwnerLifecycleMembership(businessId, actorUserId))) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  const business = await getBusinessLifecycleTarget(businessId);

  if (!business) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  if (business.deletedAt) {
    return {
      ok: false,
      reason: "trash-required",
    };
  }

  if (business.archivedAt) {
    return {
      ok: false,
      reason: "already-archived",
    };
  }

  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(businesses)
      .set({
        archivedAt: now,
        archivedBy: actorUserId,
        deletedAt: null,
        deletedBy: null,
        updatedAt: now,
      })
      .where(eq(businesses.id, businessId));

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      actorUserId,
      type: "business.archived",
      summary: "Business archived.",
      metadata: {},
      createdAt: now,
      updatedAt: now,
    });

    await writeAuditLog(tx, {
      businessId,
      actorUserId,
      entityType: "business",
      entityId: businessId,
      action: "business.archived",
      metadata: {
        businessName: business.name,
        businessSlug: business.slug,
      },
      createdAt: now,
    });
  });

  return {
    ok: true,
    businessSlug: business.slug,
    nextState: "archived",
  };
}

export async function unarchiveBusiness({
  businessId,
  actorUserId,
}: BusinessLifecycleMutationInput): Promise<BusinessLifecycleResult> {
  if (!(await requireOwnerLifecycleMembership(businessId, actorUserId))) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  const business = await getBusinessLifecycleTarget(businessId);

  if (!business) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  if (business.deletedAt) {
    return {
      ok: false,
      reason: "trash-required",
    };
  }

  if (!business.archivedAt) {
    return {
      ok: false,
      reason: "already-active",
    };
  }

  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(businesses)
      .set({
        archivedAt: null,
        archivedBy: null,
        updatedAt: now,
      })
      .where(eq(businesses.id, businessId));

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      actorUserId,
      type: "business.restored",
      summary: "Business restored to active.",
      metadata: {
        from: "archived",
      },
      createdAt: now,
      updatedAt: now,
    });

    await writeAuditLog(tx, {
      businessId,
      actorUserId,
      entityType: "business",
      entityId: businessId,
      action: "business.restored",
      metadata: {
        businessName: business.name,
        businessSlug: business.slug,
        from: "archived",
      },
      createdAt: now,
    });
  });

  return {
    ok: true,
    businessSlug: business.slug,
    nextState: "active",
  };
}

export async function restoreBusiness({
  businessId,
  actorUserId,
}: BusinessLifecycleMutationInput): Promise<BusinessLifecycleResult> {
  if (!(await requireOwnerLifecycleMembership(businessId, actorUserId))) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  const business = await getBusinessLifecycleTarget(businessId);

  if (!business) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  if (!business.deletedAt) {
    return {
      ok: false,
      reason: "already-active",
    };
  }

  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(businesses)
      .set({
        archivedAt: null,
        archivedBy: null,
        deletedAt: null,
        deletedBy: null,
        updatedAt: now,
      })
      .where(eq(businesses.id, businessId));

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      actorUserId,
      type: "business.restored",
      summary: "Business restored from trash.",
      metadata: {
        from: "trash",
      },
      createdAt: now,
      updatedAt: now,
    });

    await writeAuditLog(tx, {
      businessId,
      actorUserId,
      entityType: "business",
      entityId: businessId,
      action: "business.restored",
      metadata: {
        businessName: business.name,
        businessSlug: business.slug,
        from: "trash",
      },
      createdAt: now,
    });
  });

  return {
    ok: true,
    businessSlug: business.slug,
    nextState: "active",
  };
}

export async function deleteBusinessPermanently({
  businessId,
  actorUserId,
  confirmation,
}: {
  businessId: string;
  actorUserId: string;
  confirmation: string;
}): Promise<
  | { ok: true }
  | { ok: false; reason: "not-found" | "confirmation-mismatch" }
> {
  if (!(await requireOwnerLifecycleMembership(businessId, actorUserId))) {
    return { ok: false, reason: "not-found" };
  }

  const business = await getBusinessLifecycleTarget(businessId);

  if (!business) {
    return { ok: false, reason: "not-found" };
  }

  if (confirmation.trim().toLowerCase() !== business.name.trim().toLowerCase()) {
    return { ok: false, reason: "confirmation-mismatch" };
  }

  await db.delete(businesses).where(eq(businesses.id, businessId));

  return { ok: true };
}

