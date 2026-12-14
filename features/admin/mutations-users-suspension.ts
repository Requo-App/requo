/** Admin user suspension actions: suspend and unsuspend. */
"use server";

import { eq, or } from "drizzle-orm";

import { requireAdminUser } from "@/features/admin/access";
import {
  runAdminMutationWithAudit,
} from "@/features/admin/audit";
import {
  adminSuspendUserSchema,
  adminUnsuspendUserSchema,
  type AdminSuspendUserInput,
  type AdminUnsuspendUserInput,
} from "@/features/admin/schemas";
import type { AdminActionResult } from "@/features/admin/types";
import {
  session,
  user,
} from "@/lib/db/schema";

import { loadTargetUserSummary, mapZodFieldErrors, guardAgainstSelfTarget, resolveAuditContext, processConfirmToken, revalidateUserManagementTags, fanOutAccountAuditLog } from "./mutations-shared";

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
