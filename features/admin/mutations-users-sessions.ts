/** Admin user session actions: revoke all sessions for a user. */
"use server";

import { eq, or } from "drizzle-orm";

import { requireAdminUser } from "@/features/admin/access";
import {
  runAdminMutationWithAudit,
  type DbTransaction,
} from "@/features/admin/audit";
import {
  adminRevokeAllSessionsSchema,
  type AdminRevokeAllSessionsInput,
} from "@/features/admin/schemas";
import type { AdminActionResult } from "@/features/admin/types";
import {
  session,
} from "@/lib/db/schema";

import { loadTargetUserSummary, mapZodFieldErrors, guardAgainstSelfTarget, resolveAuditContext, processConfirmToken, revalidateUserManagementTags, fanOutAccountAuditLog } from "./mutations-shared";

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
