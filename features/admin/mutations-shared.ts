/**
 * Shared admin-action primitives: target-user loading, Zod field-error mapping, self-target guard, audit context, password-confirm tokens, cache revalidation, account audit fan-out. No "use server" here — these are plain server helpers imported by the action modules.
 */
import "server-only";

import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";

import {
  writeAdminAuditLog,
  type AdminAuditContext,
} from "@/features/admin/audit";
import { consumePasswordConfirmToken } from "@/features/admin/confirm";
import {
  type AdminAction,
  type AdminTargetType,
} from "@/features/admin/constants";
import type { AdminActionResult } from "@/features/admin/types";
import { writeAccountAuditLogsForUser } from "@/features/audit/mutations";
import type { AuditAction } from "@/features/audit/types";
import {
  type AuthSession,
  type AuthUser,
} from "@/lib/auth/session";
import {
  adminAiTag,
  adminAuditTag,
  adminBusinessesTag,
  adminDashboardTag,
  adminEmailsTag,
  adminSubscriptionsTag,
  adminSystemTag,
  adminUsageTag,
  adminUsersTag,
} from "@/lib/cache/admin-tags";
import { db } from "@/lib/db/client";
import {
  user,
} from "@/lib/db/schema";

/* ──────────────────────────────────────────────────────────────────────────
 * Shared helpers
 *
 * This file is the single entry point for admin-initiated mutations
 * (tasks 7.1, 8.1, and 9.1 each append here). The helpers below keep
 * the access gate + password re-confirmation + self-target guard logic
 * consistent across every action so the per-action bodies stay small
 * and focused on the actual write.
 * ────────────────────────────────────────────────────────────────────── */

type ZodIssue = { path: PropertyKey[]; message: string };

type FieldErrors = Record<string, string[]>;

/**
 * Summary of a target user resolved once at the top of each mutation.
 * Kept in a shared shape so mutations that need email/name for audit
 * metadata can avoid a second round-trip to `user`.
 */
type TargetUserSummary = {
  id: string;
  email: string;
  name: string;
  role: string | null;
};

/**
 * Resolve a minimal target-user snapshot for audit metadata. Returns
 * `null` when the user no longer exists (Req 4 error-path copy). Runs
 * outside the mutation transaction — the main tx re-checks inside
 * `runAdminMutationWithAudit` via its own query so concurrent deletes
 * still surface as "target not found".
 */
export async function loadTargetUserSummary(
  userId: string,
): Promise<TargetUserSummary | null> {
  const [row] = await db
    .select({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  return row ?? null;
}

export function mapZodFieldErrors(issues: readonly ZodIssue[]): FieldErrors {
  return issues.reduce<FieldErrors>((acc, issue) => {
    const key = issue.path[0]?.toString() ?? "_form";
    const bucket = acc[key] ?? (acc[key] = []);
    bucket.push(issue.message);
    return acc;
  }, {});
}

/**
 * Reject self-targeted destructive actions per Req 4.6. The helper
 * returns an envelope rather than throwing so callers can short-circuit
 * cleanly and avoid leaking the guard into the mutation transaction.
 */
export function guardAgainstSelfTarget(
  adminId: string,
  targetId: string,
): AdminActionResult | null {
  if (adminId === targetId) {
    return {
      ok: false,
      error: "You can't run this action on your own account.",
    };
  }

  return null;
}

/**
 * Derive the shared audit context from a resolved admin + session,
 * propagating the impersonation tag when the session is carrying one.
 * Centralising this keeps `metadata.impersonatedUserId` consistent with
 * Req 10.3.
 */
export function resolveAuditContext(
  admin: AuthUser,
  authSession: AuthSession,
): AdminAuditContext {
  const impersonatedBy = authSession.session?.impersonatedBy ?? null;

  return {
    adminUserId: admin.id,
    adminEmail: admin.email,
    // When the admin is acting through an impersonation session, the
    // "active" user id is the impersonated target; preserve that on
    // every audit row so reads can still attribute the mutation.
    impersonatedUserId: impersonatedBy ? authSession.user.id : null,
  };
}

type ConfirmTokenFailureResult = {
  ok: false;
  error: string;
};

/**
 * Consume the password confirmation token inside the same logical
 * request as the mutation. On any failure we write a
 * `confirmation.failed` audit row (Req 9.3) with a structured metadata
 * payload describing the intended destructive action so the audit feed
 * shows an attempted + blocked mutation, not a silent reject.
 *
 * The audit write here is best-effort — if the write itself fails the
 * caller still sees the "confirm your password" envelope (no data
 * leaked, no mutation run).
 */
export async function processConfirmToken(
  auditContext: AdminAuditContext,
  confirmToken: string,
  intendedAction: AdminAction,
  intendedTargetId: string,
  intendedTargetType: AdminTargetType = "user",
): Promise<{ ok: true } | ConfirmTokenFailureResult> {
  const result = await consumePasswordConfirmToken(confirmToken, {
    adminUserId: auditContext.adminUserId,
    intendedAction,
    intendedTargetId,
    intendedTargetType,
  });

  if (result.ok) {
    return { ok: true };
  }

  try {
    await writeAdminAuditLog({
      context: auditContext,
      action: "confirmation.failed",
      targetType: intendedTargetType,
      targetId: intendedTargetId,
      metadata: {
        reason: result.reason,
        intendedAction,
        intendedTargetId,
        intendedTargetType,
      },
    });
  } catch (error) {
    console.error(
      "Failed to write confirmation.failed admin audit log.",
      error,
    );
  }

  return {
    ok: false,
    error: "Confirm your password to continue.",
  };
}

/**
 * Revalidate every admin-console cache tag.
 *
 * Broad-cascade mutations (user delete, subscription overrides) touch
 * counts, lists, details, and aggregates across the whole console, so
 * they bust everything rather than enumerating affected surfaces.
 * Narrow mutations keep their targeted sets below.
 */
export function revalidateAdminDomainTags() {
  revalidateTag(adminDashboardTag(), "max");
  revalidateTag(adminUsersTag(), "max");
  revalidateTag(adminBusinessesTag(), "max");
  revalidateTag(adminSubscriptionsTag(), "max");
  revalidateTag(adminAuditTag(), "max");
  revalidateTag(adminSystemTag(), "max");
  revalidateTag(adminAiTag(), "max");
  revalidateTag(adminEmailsTag(), "max");
  revalidateTag(adminUsageTag(), "max");
}

/**
 * Revalidate the standard set of tags touched by a narrow user-management
 * mutation (verify, revoke, suspend, promote, …). Delete and subscription
 * overrides cascade further and use `revalidateAdminDomainTags` instead.
 */
export function revalidateUserManagementTags() {
  revalidateTag(adminUsersTag(), "max");
  revalidateTag(adminAuditTag(), "max");
  revalidateTag(adminDashboardTag(), "max");
}

/**
 * Fan out a destructive admin action to the business-scoped `audit_logs`
 * table so every business the target user is a member of shows a
 * "Requo support acted on your account" row. Errors are logged but do
 * not fail the caller — the admin audit row is the authoritative
 * record, the fan-out is a convenience surface.
 */
export async function fanOutAccountAuditLog(
  targetUserId: string,
  action: AuditAction,
  admin: AuthUser,
  metadata: Record<string, unknown>,
): Promise<void> {
  try {
    await writeAccountAuditLogsForUser(targetUserId, {
      actorUserId: admin.id,
      actorName: admin.name,
      actorEmail: admin.email,
      action,
      metadata: {
        byAdmin: true,
        ...metadata,
      },
      source: "admin",
      createdAt: new Date(),
    });
  } catch (error) {
    console.error(
      "Failed to fan out admin action to business audit logs.",
      error,
    );
  }
}
