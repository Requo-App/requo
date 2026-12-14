/**
 * Admin business lifecycle actions: archive, restore, delete (plus the shared target-business loader billing actions reuse).
 */
"use server";

import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";

import { requireAdminUser } from "@/features/admin/access";
import {
  runAdminMutationWithAudit,
} from "@/features/admin/audit";
import {
  adminArchiveBusinessSchema,
  adminRestoreBusinessSchema,
  adminDeleteBusinessSchema,
  type AdminArchiveBusinessInput,
  type AdminRestoreBusinessInput,
  type AdminDeleteBusinessInput,
} from "@/features/admin/schemas";
import type { AdminActionResult } from "@/features/admin/types";
import {
  adminAuditTag,
  adminBusinessesTag,
  adminDashboardTag,
} from "@/lib/cache/admin-tags";
import {
  getPublicBusinessProfileCacheTags,
  updateCacheTags,
} from "@/lib/cache/business-tags";
import { db } from "@/lib/db/client";
import {
  businesses,
} from "@/lib/db/schema";

import { mapZodFieldErrors, resolveAuditContext, processConfirmToken } from "./mutations-shared";

/**
 * Revalidate the standard set of tags touched by a narrow business
 * lifecycle mutation (archive, restore, soft-delete). Lists, counts,
 * and the audit feed all change; subscription aggregates do not.
 *
 * Delete and restore also flip the dashboard shell's cached
 * `businessSlugExists` answer, which is tagged with the public profile
 * tags. Pass the slug so that read is purged with the mutation instead of
 * waiting out `hotBusinessCacheLife`.
 */
function revalidateBusinessLifecycleTags(slug?: string) {
  revalidateTag(adminBusinessesTag(), "max");
  revalidateTag(adminDashboardTag(), "max");
  revalidateTag(adminAuditTag(), "max");

  if (slug) {
    updateCacheTags(getPublicBusinessProfileCacheTags(slug));
  }
}

/** Minimal business snapshot for lifecycle guards + audit metadata. */
type TargetBusinessSummary = {
  id: string;
  name: string;
  slug: string;
  archivedAt: Date | null;
  deletedAt: Date | null;
};

export async function loadTargetBusinessSummary(
  businessId: string,
): Promise<TargetBusinessSummary | null> {
  const [row] = await db
    .select({
      id: businesses.id,
      name: businesses.name,
      slug: businesses.slug,
      archivedAt: businesses.archivedAt,
      deletedAt: businesses.deletedAt,
    })
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .limit(1);

  return row ?? null;
}

/* ──────────────────────────────────────────────────────────────────────────
 * Business lifecycle mutations (archive / restore / soft-delete)
 *
 * Soft state only: archive sets `archivedAt`, delete sets `deletedAt`
 * (clearing any archive), restore clears both. No hard deletes — the
 * rows stay queryable on the detail page and the audit trail keeps the
 * full history. Each action is gated by the password re-confirmation
 * token and recorded as a `business.*` admin audit row, mirroring the
 * user-management mutations above.
 * ────────────────────────────────────────────────────────────────────── */

/**
 * Archive a business (read-only, hidden from active views, restorable).
 * Rejects deleted or already-archived rows so repeat invocations
 * surface state instead of silently no-opping.
 */
export async function archiveBusinessAction(
  input: AdminArchiveBusinessInput,
): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminArchiveBusinessSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "We couldn't verify that request. Refresh and try again.",
      fieldErrors: mapZodFieldErrors(parsed.error.issues),
    };
  }

  const { businessId, confirmToken } = parsed.data;

  const tokenResult = await processConfirmToken(
    auditContext,
    confirmToken,
    "business.archive",
    businessId,
    "business",
  );
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const target = await loadTargetBusinessSummary(businessId);
  if (!target) {
    return { ok: false, error: "That business no longer exists." };
  }
  if (target.deletedAt) {
    return {
      ok: false,
      error: "That business is deleted. Restore it before archiving.",
    };
  }
  if (target.archivedAt) {
    return { ok: false, error: "That business is already archived." };
  }

  try {
    await runAdminMutationWithAudit(
      auditContext,
      {
        action: "business.archive",
        targetType: "business",
        targetId: target.id,
        metadata: {
          businessName: target.name,
          businessSlug: target.slug,
        },
      },
      async (tx) => {
        await tx
          .update(businesses)
          .set({
            archivedAt: new Date(),
            archivedBy: admin.id,
            deletedAt: null,
            deletedBy: null,
            updatedAt: new Date(),
          })
          .where(eq(businesses.id, target.id));
      },
    );
  } catch (error) {
    console.error("Failed to archive business.", error);
    return {
      ok: false,
      error: "We couldn't archive that business right now. Try again.",
    };
  }

  revalidateBusinessLifecycleTags();

  return { ok: true, message: `Archived ${target.name}.` };
}

/**
 * Restore an archived or deleted business back to active. Clears both
 * `archivedAt` and `deletedAt` so a trashed-then-archived edge state
 * converges to active in one step.
 */
export async function restoreBusinessAction(
  input: AdminRestoreBusinessInput,
): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminRestoreBusinessSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "We couldn't verify that request. Refresh and try again.",
      fieldErrors: mapZodFieldErrors(parsed.error.issues),
    };
  }

  const { businessId, confirmToken } = parsed.data;

  const tokenResult = await processConfirmToken(
    auditContext,
    confirmToken,
    "business.restore",
    businessId,
    "business",
  );
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const target = await loadTargetBusinessSummary(businessId);
  if (!target) {
    return { ok: false, error: "That business no longer exists." };
  }
  if (!target.archivedAt && !target.deletedAt) {
    return { ok: false, error: "That business is already active." };
  }

  const fromState = target.deletedAt ? "deleted" : "archived";

  try {
    await runAdminMutationWithAudit(
      auditContext,
      {
        action: "business.restore",
        targetType: "business",
        targetId: target.id,
        metadata: {
          businessName: target.name,
          businessSlug: target.slug,
          from: fromState,
        },
      },
      async (tx) => {
        await tx
          .update(businesses)
          .set({
            archivedAt: null,
            archivedBy: null,
            deletedAt: null,
            deletedBy: null,
            updatedAt: new Date(),
          })
          .where(eq(businesses.id, target.id));
      },
    );
  } catch (error) {
    console.error("Failed to restore business.", error);
    return {
      ok: false,
      error: "We couldn't restore that business right now. Try again.",
    };
  }

  revalidateBusinessLifecycleTags(target.slug);

  return { ok: true, message: `Restored ${target.name}.` };
}

/**
 * Soft-delete a business (hidden from lists, restorable from the
 * detail page). Clears any archive flag so restore converges to
 * active. There is no admin hard-delete — permanent removal stays
 * with the owner's business deletion flow.
 */
export async function deleteBusinessAction(
  input: AdminDeleteBusinessInput,
): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminDeleteBusinessSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "We couldn't verify that request. Refresh and try again.",
      fieldErrors: mapZodFieldErrors(parsed.error.issues),
    };
  }

  const { businessId, confirmToken } = parsed.data;

  const tokenResult = await processConfirmToken(
    auditContext,
    confirmToken,
    "business.delete",
    businessId,
    "business",
  );
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const target = await loadTargetBusinessSummary(businessId);
  if (!target) {
    return { ok: false, error: "That business no longer exists." };
  }
  if (target.deletedAt) {
    return { ok: false, error: "That business is already deleted." };
  }

  try {
    await runAdminMutationWithAudit(
      auditContext,
      {
        action: "business.delete",
        targetType: "business",
        targetId: target.id,
        metadata: {
          businessName: target.name,
          businessSlug: target.slug,
          wasArchived: Boolean(target.archivedAt),
        },
      },
      async (tx) => {
        await tx
          .update(businesses)
          .set({
            archivedAt: null,
            archivedBy: null,
            deletedAt: new Date(),
            deletedBy: admin.id,
            updatedAt: new Date(),
          })
          .where(eq(businesses.id, target.id));
      },
    );
  } catch (error) {
    console.error("Failed to delete business.", error);
    return {
      ok: false,
      error: "We couldn't delete that business right now. Try again.",
    };
  }

  revalidateBusinessLifecycleTags(target.slug);

  return { ok: true, message: `Deleted ${target.name}.` };
}
