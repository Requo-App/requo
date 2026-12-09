/**
 * Admin user actions: revoke sessions, suspend/unsuspend, delete, promote/demote.
 */
"use server";

import { and, count, eq, or } from "drizzle-orm";

import { requireAdminUser } from "@/features/admin/access";
import {
  runAdminMutationWithAudit,
  writeAdminAuditLog,
  type DbTransaction,
} from "@/features/admin/audit";
import {
  adminDeleteUserSchema,
  adminDemoteUserSchema,
  adminPromoteUserSchema,
  adminRevokeAllSessionsSchema,
  adminSuspendUserSchema,
  adminUnsuspendUserSchema,
  type AdminDeleteUserInput,
  type AdminDemoteUserInput,
  type AdminPromoteUserInput,
  type AdminRevokeAllSessionsInput,
  type AdminSuspendUserInput,
  type AdminUnsuspendUserInput,
} from "@/features/admin/schemas";
import type { AdminActionResult } from "@/features/admin/types";
import { db } from "@/lib/db/client";
import {
  businesses,
  session,
  user,
} from "@/lib/db/schema";

import { loadTargetUserSummary, mapZodFieldErrors, guardAgainstSelfTarget, resolveAuditContext, processConfirmToken, revalidateUserManagementTags, revalidateAdminDomainTags, fanOutAccountAuditLog } from "./mutations-shared";

/**
 * Raised when a demotion loses the race with another role change. The
 * transaction rolls back (including the audit row), and the action returns the
 * same stale-target message as the pre-check.
 */
class DemoteTargetNotAdminError extends Error {
  constructor() {
    super("Target is no longer an admin.");
    this.name = "DemoteTargetNotAdminError";
  }
}

/**
 * Revoke every Better Auth session row for the target (Req 4.2). Runs
 * as a direct Drizzle delete inside the audit transaction so any audit
 * failure rolls the delete back. The admin's own session cookie is
 * scoped by user id so their session is never touched.
 */
export async function revokeAllSessionsAction(
  input: AdminRevokeAllSessionsInput,
): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminRevokeAllSessionsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "We couldn't verify that request. Refresh and try again.",
      fieldErrors: mapZodFieldErrors(parsed.error.issues),
    };
  }

  const { targetUserId, confirmToken } = parsed.data;

  const selfGuard = guardAgainstSelfTarget(admin.id, targetUserId);
  if (selfGuard) {
    return selfGuard;
  }

  const tokenResult = await processConfirmToken(
    auditContext,
    confirmToken,
    "user.revoke_all_sessions",
    targetUserId,
  );
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const target = await loadTargetUserSummary(targetUserId);
  if (!target) {
    return { ok: false, error: "That user no longer exists." };
  }

  let revokedCount = 0;

  try {
    await runAdminMutationWithAudit(
      auditContext,
      {
        action: "user.revoke_all_sessions",
        targetType: "user",
        targetId: target.id,
        metadata: {
          targetEmail: target.email,
        },
      },
      async (tx: DbTransaction) => {
        // Include impersonation rows the target started; those are owned
        // by the impersonated user (`userId`) and only reference the
        // target in `impersonatedBy`.
        const deleted = await tx
          .delete(session)
          .where(
            or(
              eq(session.userId, target.id),
              eq(session.impersonatedBy, target.id),
            ),
          )
          .returning({ id: session.id });
        revokedCount = deleted.length;
      },
    );
  } catch (error) {
    console.error("Failed to revoke user sessions.", error);
    return {
      ok: false,
      error: "We couldn't revoke sessions right now. Try again.",
    };
  }

  await fanOutAccountAuditLog(target.id, "account.sessions_revoked", admin, {
    accountEmail: target.email,
    revokedSessions: revokedCount,
  });

  revalidateUserManagementTags();

  return {
    ok: true,
    message: `Signed ${target.email} out of ${revokedCount} session${
      revokedCount === 1 ? "" : "s"
    }.`,
  };
}

/**
 * Suspend a target user (Req 4.3). Sets the Better Auth admin plugin's
 * `banned` column to `true` along with the provided reason, and clears
 * any prior expiry so the suspension is indefinite until unsuspended.
 * The plugin's pre-session hook refuses sign-in while `banned = true`.
 */
export async function suspendUserAction(
  input: AdminSuspendUserInput,
): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminSuspendUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "We couldn't verify that request. Refresh and try again.",
      fieldErrors: mapZodFieldErrors(parsed.error.issues),
    };
  }

  const { targetUserId, reason, confirmToken } = parsed.data;

  const selfGuard = guardAgainstSelfTarget(admin.id, targetUserId);
  if (selfGuard) {
    return selfGuard;
  }

  const tokenResult = await processConfirmToken(
    auditContext,
    confirmToken,
    "user.suspend",
    targetUserId,
  );
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const target = await loadTargetUserSummary(targetUserId);
  if (!target) {
    return { ok: false, error: "That user no longer exists." };
  }

  try {
    await runAdminMutationWithAudit(
      auditContext,
      {
        action: "user.suspend",
        targetType: "user",
        targetId: target.id,
        metadata: {
          targetEmail: target.email,
          reason: reason ?? null,
        },
      },
      async (tx) => {
        await tx
          .update(user)
          .set({
            banned: true,
            banReason: reason ?? null,
            banExpires: null,
            updatedAt: new Date(),
          })
          .where(eq(user.id, target.id));

        // Drop existing sessions so the suspension cannot refresh a cookie
        // cache that still carries the pre-ban user. An impersonation row is
        // owned by the impersonated user (`userId`) and references the admin
        // in `impersonatedBy`, so both directions must go.
        await tx
          .delete(session)
          .where(
            or(
              eq(session.userId, target.id),
              eq(session.impersonatedBy, target.id),
            ),
          );
      },
    );
  } catch (error) {
    console.error("Failed to suspend user.", error);
    return {
      ok: false,
      error: "We couldn't suspend that account right now. Try again.",
    };
  }

  await fanOutAccountAuditLog(target.id, "account.suspended", admin, {
    accountEmail: target.email,
    reason: reason ?? null,
  });

  revalidateUserManagementTags();

  return {
    ok: true,
    message: `Suspended ${target.email}.`,
  };
}

/**
 * Reverse a prior suspension (Req 4.4). Clears both the reason and the
 * expiry so the target can sign in again. Intentionally does NOT
 * require self-target rejection — the destructive guard only applies
 * to actions that remove access.
 */
export async function unsuspendUserAction(
  input: AdminUnsuspendUserInput,
): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminUnsuspendUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "We couldn't verify that request. Refresh and try again.",
      fieldErrors: mapZodFieldErrors(parsed.error.issues),
    };
  }

  const { targetUserId, confirmToken } = parsed.data;

  const tokenResult = await processConfirmToken(
    auditContext,
    confirmToken,
    "user.unsuspend",
    targetUserId,
  );
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const target = await loadTargetUserSummary(targetUserId);
  if (!target) {
    return { ok: false, error: "That user no longer exists." };
  }

  try {
    await runAdminMutationWithAudit(
      auditContext,
      {
        action: "user.unsuspend",
        targetType: "user",
        targetId: target.id,
        metadata: {
          targetEmail: target.email,
        },
      },
      async (tx) => {
        await tx
          .update(user)
          .set({
            banned: false,
            banReason: null,
            banExpires: null,
            updatedAt: new Date(),
          })
          .where(eq(user.id, target.id));
      },
    );
  } catch (error) {
    console.error("Failed to unsuspend user.", error);
    return {
      ok: false,
      error: "We couldn't reinstate that account right now. Try again.",
    };
  }

  await fanOutAccountAuditLog(target.id, "account.unsuspended", admin, {
    accountEmail: target.email,
  });

  revalidateUserManagementTags();

  return {
    ok: true,
    message: `Reinstated ${target.email}.`,
  };
}

/**
 * Hard-delete a target user (Req 4.5). We cannot call
 * `auth.api.deleteUser` here because it only deletes the session
 * owner's account, and the admin plugin's `removeUser` endpoint
 * requires a role-based admin check that our env-driven admin model
 * does not satisfy. Instead we inline the essential parts of the
 * existing `lib/auth/config.ts#deleteUser.beforeDelete` hook:
 *
 * 1. Run `getAccountDeletionPreflight` so we never delete a user who
 *    still owns a business (the `businesses.owner_user_id` FK uses
 *    `ON DELETE RESTRICT`, so a raw delete would throw anyway, and we
 *    want a friendly error instead of a 500).
 * 2. Fan out `account.deleted` to every business the target is a
 *    member of BEFORE the delete — once the user row is gone, its
 *    `business_members` rows cascade and we would lose the fan-out
 *    target set.
 * 3. Run the delete + admin audit row inside a single Drizzle
 *    transaction so audit write failures roll the delete back.
 * 4. Clean up storage assets (profile avatar) after the transaction
 *    commits — storage is not transactional, so we do this last.
 *
 * On failure we still record a `confirmation.failed`-style row via the
 * post-mutation audit writer (with `failed: true` metadata) so the
 * audit trail reflects the attempt.
 */
export async function deleteUserAction(
  input: AdminDeleteUserInput,
): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminDeleteUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "We couldn't verify that request. Refresh and try again.",
      fieldErrors: mapZodFieldErrors(parsed.error.issues),
    };
  }

  const { targetUserId, confirmToken } = parsed.data;

  const selfGuard = guardAgainstSelfTarget(admin.id, targetUserId);
  if (selfGuard) {
    return selfGuard;
  }

  const tokenResult = await processConfirmToken(
    auditContext,
    confirmToken,
    "user.delete",
    targetUserId,
  );
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const target = await loadTargetUserSummary(targetUserId);
  if (!target) {
    return { ok: false, error: "That user no longer exists." };
  }

  // Preflight: mirrors `lib/auth/config.ts#deleteUser.beforeDelete`
  // so the admin sees the same "transfer ownership first" message the
  // normal account delete flow does. Lazy import avoids a cycle —
  // `features/account/queries` imports from this feature's siblings.
  const { getAccountDeletionPreflight } = await import(
    "@/features/account/queries"
  );
  const preflight = await getAccountDeletionPreflight(target.id);

  if (!preflight.allowed) {
    const blocker =
      preflight.blockers[0]?.message ??
      "Resolve the target's owned businesses or ownership before deleting.";

    try {
      await writeAdminAuditLog({
        context: auditContext,
        action: "user.delete",
        targetType: "user",
        targetId: target.id,
        metadata: {
          failed: true,
          reason: "preflight_blocked",
          blockers: preflight.blockers,
          targetEmail: target.email,
        },
      });
    } catch (auditError) {
      console.error("Failed to write blocked-delete admin audit log.", auditError);
    }

    return { ok: false, error: blocker };
  }

  // Fan out BEFORE the delete so we still have membership rows to
  // target. Errors in fan-out are swallowed so the admin action is not
  // blocked by downstream audit writes.
  await fanOutAccountAuditLog(target.id, "account.deleted", admin, {
    accountEmail: target.email,
  });

  try {
    await runAdminMutationWithAudit(
      auditContext,
      {
        action: "user.delete",
        targetType: "user",
        targetId: target.id,
        metadata: {
          targetEmail: target.email,
          targetName: target.name,
        },
      },
      async (tx) => {
        // Double-check ownership inside the tx — a concurrent business
        // handoff after preflight would otherwise deadlock against the
        // FK. The cheap count here guards against the race without
        // holding extra locks.
        const [ownedRow] = await tx
          .select({ id: businesses.id })
          .from(businesses)
          .where(eq(businesses.ownerUserId, target.id))
          .limit(1);

        if (ownedRow) {
          throw new Error(
            "The target acquired a business ownership after preflight. Retry.",
          );
        }

        // Delete the user row before the impersonation sessions so this path
        // takes the user lock before session locks, matching demote, suspend,
        // and the impersonation re-check. The user's own sessions cascade.
        await tx.delete(user).where(eq(user.id, target.id));

        // Impersonation sessions the target started are owned by the
        // impersonated users and only reference the target in `impersonatedBy`,
        // so the cascade does not remove them. Delete them explicitly so
        // deleting an admin cannot leave one active.
        await tx
          .delete(session)
          .where(eq(session.impersonatedBy, target.id));
      },
    );
  } catch (error) {
    console.error("Failed to delete user.", error);

    try {
      await writeAdminAuditLog({
        context: auditContext,
        action: "user.delete",
        targetType: "user",
        targetId: target.id,
        metadata: {
          failed: true,
          reason: error instanceof Error ? error.message : "unknown",
          targetEmail: target.email,
        },
      });
    } catch (auditError) {
      console.error("Failed to write failed-delete admin audit log.", auditError);
    }

    return {
      ok: false,
      error: "We couldn't delete that account right now. Try again.",
    };
  }

  // Storage cleanup is not transactional — perform it only after the
  // delete commits so a rolled-back tx does not orphan a file we
  // already removed. Failures here are logged but not surfaced; the
  // user row is already gone.
  try {
    const { cleanupDeletedAccountAssets } = await import(
      "@/features/account/mutations"
    );
    await cleanupDeletedAccountAssets(target.id);
  } catch (error) {
    console.error(
      "Failed to clean up storage assets for deleted admin target.",
      error,
    );
  }

  revalidateAdminDomainTags();

  return {
    ok: true,
    message: `Deleted ${target.email}.`,
  };
}

/* ──────────────────────────────────────────────────────────────────────────
 * Role management mutations (promote/demote admin)
 * ────────────────────────────────────────────────────────────────────── */

/**
 * Promotes a user to role = "admin", granting access to the admin
 * console. Requires a password re-confirmation token. Self-promotion is
 * a no-op for already-admin users (the UI hides the action), but the
 * self-target guard keeps the server-side invariant explicit.
 */
export async function promoteToAdminAction(
  input: AdminPromoteUserInput,
): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminPromoteUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "We couldn't verify that request. Refresh and try again.",
      fieldErrors: mapZodFieldErrors(parsed.error.issues),
    };
  }

  const { targetUserId, confirmToken } = parsed.data;

  const selfGuard = guardAgainstSelfTarget(admin.id, targetUserId);
  if (selfGuard) {
    return selfGuard;
  }

  const tokenResult = await processConfirmToken(
    auditContext,
    confirmToken,
    "user.promote_admin",
    targetUserId,
  );
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const target = await loadTargetUserSummary(targetUserId);
  if (!target) {
    return { ok: false, error: "That user no longer exists." };
  }

  try {
    await runAdminMutationWithAudit(
      auditContext,
      {
        action: "user.promote_admin",
        targetType: "user",
        targetId: target.id,
        metadata: {
          targetEmail: target.email,
        },
      },
      async (tx) => {
        await tx
          .update(user)
          .set({ role: "admin", updatedAt: new Date() })
          .where(eq(user.id, target.id));
      },
    );
  } catch (error) {
    console.error("Failed to promote user to admin.", error);
    return {
      ok: false,
      error: "We couldn't promote that user right now. Try again.",
    };
  }

  revalidateUserManagementTags();

  return {
    ok: true,
    message: `Promoted ${target.email} to admin.`,
  };
}

/**
 * Demotes a user from role = "admin" back to "user". Requires a
 * password re-confirmation token and enforces a last-admin guard so the
 * final remaining admin can never be removed via this path, preventing
 * lockout.
 */
export async function demoteFromAdminAction(
  input: AdminDemoteUserInput,
): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminDemoteUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "We couldn't verify that request. Refresh and try again.",
      fieldErrors: mapZodFieldErrors(parsed.error.issues),
    };
  }

  const { targetUserId, confirmToken } = parsed.data;

  const selfGuard = guardAgainstSelfTarget(admin.id, targetUserId);
  if (selfGuard) {
    return selfGuard;
  }

  const tokenResult = await processConfirmToken(
    auditContext,
    confirmToken,
    "user.demote_admin",
    targetUserId,
  );
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const target = await loadTargetUserSummary(targetUserId);
  if (!target) {
    return { ok: false, error: "That user no longer exists." };
  }

  if (target.role !== "admin") {
    return { ok: false, error: "That user is no longer an admin." };
  }

  // Last-admin guard: refuse to demote the final remaining admin.
  const [adminCountRow] = await db
    .select({ count: count() })
    .from(user)
    .where(and(eq(user.role, "admin"), eq(user.banned, false)));

  const adminCount = Number(adminCountRow?.count ?? 0);

  if (adminCount <= 1) {
    try {
      await writeAdminAuditLog({
        context: auditContext,
        action: "user.demote_admin",
        targetType: "user",
        targetId: target.id,
        metadata: {
          failed: true,
          reason: "last_admin_guard",
          targetEmail: target.email,
        },
      });
    } catch (auditError) {
      console.error("Failed to write blocked demote admin audit log.", auditError);
    }

    return {
      ok: false,
      error: "You can't remove the last remaining admin.",
    };
  }

  try {
    await runAdminMutationWithAudit(
      auditContext,
      {
        action: "user.demote_admin",
        targetType: "user",
        targetId: target.id,
        metadata: {
          targetEmail: target.email,
        },
      },
      async (tx) => {
        const updated = await tx
          .update(user)
          .set({ role: "user", updatedAt: new Date() })
          .where(and(eq(user.id, target.id), eq(user.role, "admin")))
          .returning({ id: user.id });

        // The pre-check above is for the normal stale-UI case. Re-assert the
        // role in the update itself so a concurrent demotion cannot make this
        // action delete a now-non-admin's fresh session and write a duplicate
        // success audit row.
        if (updated.length === 0) {
          throw new DemoteTargetNotAdminError();
        }

        // Drop the target's session rows so a demoted admin cannot keep
        // refreshing a cookie cache that still carries `role = "admin"`.
        // `requireAdminUser()` already refuses the demotion from the
        // database on the next request; this also ends the rest of the
        // session once Better Auth's cache lapses instead of leaving a
        // valid session row behind. Include impersonation rows, which are
        // owned by the impersonated user and reference the admin in
        // `impersonatedBy`.
        await tx
          .delete(session)
          .where(
            or(
              eq(session.userId, target.id),
              eq(session.impersonatedBy, target.id),
            ),
          );
      },
    );
  } catch (error) {
    if (error instanceof DemoteTargetNotAdminError) {
      return { ok: false, error: "That user is no longer an admin." };
    }

    console.error("Failed to demote user from admin.", error);
    return {
      ok: false,
      error: "We couldn't demote that user right now. Try again.",
    };
  }

  revalidateUserManagementTags();

  return {
    ok: true,
    message: `Removed admin access from ${target.email}.`,
  };
}
