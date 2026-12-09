/**
 * Admin impersonation actions: start/stop impersonation with lost-admin revocation.
 */
"use server";

import { and, eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { headers } from "next/headers";

import { requireAdminUser } from "@/features/admin/access";
import {
  writeAdminAuditLog,
  type AdminAuditContext,
} from "@/features/admin/audit";
import {
  adminStartImpersonationSchema,
  type AdminStartImpersonationInput,
} from "@/features/admin/schemas";
import type { AdminActionResult } from "@/features/admin/types";
import { getUserSafeErrorMessage } from "@/lib/action-state";
import { clearAuthSessionCookies } from "@/lib/auth/cookies";
import { auth } from "@/lib/auth/server";
import {
  getOptionalSession,
  type AuthSession,
  type AuthUser,
} from "@/lib/auth/session";
import {
  adminAuditTag,
  adminUsersTag,
} from "@/lib/cache/admin-tags";
import { db } from "@/lib/db/client";
import {
  session,
  user,
} from "@/lib/db/schema";

import { loadTargetUserSummary, mapZodFieldErrors, guardAgainstSelfTarget, resolveAuditContext, processConfirmToken } from "./mutations-shared";

/* ──────────────────────────────────────────────────────────────────────────
 * Impersonation mutations (Req 8.1 – 8.6, 10.3)
 *
 * The Better Auth admin plugin ships two server endpoints we route
 * through:
 *
 * - `auth.api.impersonateUser({ body: { userId }, headers })` creates a
 *   fresh session for the target, stamps it with `impersonatedBy =
 *   adminUserId`, and swaps the session cookie.
 * - `auth.api.stopImpersonating({ headers })` reverses the above and
 *   restores the admin's original session cookie (the plugin stashes it
 *   on an `admin_session` cookie during impersonation).
 *
 * The plugin is configured with `adminRoles: ["admin"]`, so
 * `impersonateUser` and the other admin endpoints gate on
 * `user.role === "admin"` (the same source of truth enforced by
 * `requireAdminUser()`). `allowImpersonatingAdmins: false` disallows
 * impersonating another admin server-side; we additionally reject
 * self-targeting administratively before reaching the plugin.
 *
 * Self-target rejection and the password-confirm gate run BEFORE we
 * call the plugin so a refused attempt never touches Better Auth's
 * session machinery. Req 8.6: if an impersonation session is already
 * active, stop it first on a best-effort basis before starting the new
 * one so the plugin's "admin_session" cookie is clean.
 *
 * Stop is a no-op when not impersonating (Req 8.3) and does NOT
 * require a password re-confirmation — the session cookie already
 * proves the admin is acting on their own impersonation session.
 * ────────────────────────────────────────────────────────────────────── */

/**
 * Resolve the originating admin context from an impersonation session.
 * `session.session.impersonatedBy` carries the admin's user id; the
 * live `session.user` is the impersonated target. We fetch the admin
 * row explicitly so audit writes carry the correct admin email and id
 * regardless of whose session is currently active.
 *
 * Returns `null` when the caller is not impersonating, or when the
 * originating admin user no longer exists (rare but possible if the
 * admin was deleted mid-session).
 */
async function resolveImpersonatingAdmin(
  authSession: AuthSession,
): Promise<{ adminUserId: string; adminEmail: string } | null> {
  const impersonatedBy = authSession.session?.impersonatedBy ?? null;
  if (!impersonatedBy) {
    return null;
  }

  const [row] = await db
    .select({ id: user.id, email: user.email })
    .from(user)
    .where(eq(user.id, impersonatedBy))
    .limit(1);

  if (!row) {
    return null;
  }

  return { adminUserId: row.id, adminEmail: row.email };
}

/**
 * Re-check the acting admin after Better Auth creates the impersonation
 * session. `requireAdminUser()` is database-authoritative at entry, but a
 * concurrent demotion or suspension can commit while the impersonation row is
 * being created. The `FOR UPDATE` read serializes with those mutations (they
 * update the user row before deleting sessions), so this either observes the
 * new role/ban or waits for the mutation to commit. Fail closed by deleting the
 * newly created session when the actor is no longer an active admin.
 */
async function revokeImpersonationIfActorLostAdmin(
  adminUserId: string,
  impersonationSessionId: string,
): Promise<boolean> {
  try {
    return await db.transaction(async (tx) => {
      const [actor] = await tx
        .select({ role: user.role, banned: user.banned })
        .from(user)
        .where(eq(user.id, adminUserId))
        .limit(1)
        .for("update");

      if (actor && actor.role === "admin" && !actor.banned) {
        return true;
      }

      await tx
        .delete(session)
        .where(eq(session.id, impersonationSessionId));
      return false;
    });
  } catch (error) {
    console.error(
      "Failed to verify the impersonating admin's access; revoking the new session.",
      error,
    );

    try {
      await db.delete(session).where(eq(session.id, impersonationSessionId));
    } catch (cleanupError) {
      console.error(
        "Failed to clean up the impersonation session after the access check failed.",
        cleanupError,
      );
    }

    return false;
  }
}

/**
 * Revalidate the admin-scoped cache tags touched by an impersonation
 * lifecycle event. Audit feed + users list both change (the latter
 * because a target user's "last sign-in" moves when a session is
 * created for them).
 */
function revalidateImpersonationTags() {
  revalidateTag(adminUsersTag(), "max");
  revalidateTag(adminAuditTag(), "max");
}

/**
 * Start impersonating a target user (Req 8.1). Flow:
 *
 * 1. `requireAdminUser()` — the caller must be an active admin with
 *    `role = "admin"` in the database. (This is why
 *    `startImpersonationAction` can't be called while the admin is
 *    already impersonating someone — `requireAdminUser` would see the
 *    impersonated user and reject as non-admin. We accept this: to
 *    switch targets, the admin must explicitly stop first, or reach
 *    this action from a NEW browser session. Req 8.6 is covered via a
 *    defensive pre-cleanup below for the edge case where
 *    `session.impersonatedBy` somehow is set on an admin account —
 *    that can happen briefly during a race if the admin impersonates
 *    themselves, which we already reject in step 3.)
 * 2. Zod validate the payload.
 * 3. Reject self-target (Req 8.5).
 * 4. Consume the password confirmation token (Req 9.x); on failure
 *    write a `confirmation.failed` audit row and bail.
 * 5. If the admin happens to be carrying an `impersonatedBy` flag on
 *    their own session (see note above), stop it first on a
 *    best-effort basis before starting the new one (Req 8.6).
 * 6. Call `auth.api.impersonateUser({ body: { userId }, headers })` so
 *    the plugin swaps the session cookie for a fresh session tagged
 *    with `impersonatedBy = admin.id` and stashes the admin's prior
 *    session on an `admin_session` cookie.
 * 7. Write the `impersonation.start` admin audit row.
 * 8. Revalidate admin-scoped tags so the users list reflects the new
 *    last-session-at value on the target.
 */
export async function startImpersonationAction(
  input: AdminStartImpersonationInput,
): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminStartImpersonationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "We couldn't verify that request. Refresh and try again.",
      fieldErrors: mapZodFieldErrors(parsed.error.issues),
    };
  }

  const { targetUserId, confirmToken } = parsed.data;

  // Req 8.5 — self-impersonation is always rejected.
  const selfGuard = guardAgainstSelfTarget(admin.id, targetUserId);
  if (selfGuard) {
    return selfGuard;
  }

  const tokenResult = await processConfirmToken(
    auditContext,
    confirmToken,
    "impersonation.start",
    targetUserId,
  );
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const target = await loadTargetUserSummary(targetUserId);
  if (!target) {
    return { ok: false, error: "That user no longer exists." };
  }

  const requestHeaders = await headers();

  // Req 8.6 — if an impersonation session is somehow already active
  // on this caller, stop it first. Best-effort: swallow failures so
  // the new impersonation can still proceed. The normal path is a
  // no-op since `requireAdminUser` above implies we're an admin, not
  // inside an impersonation session.
  if (authSession.session?.impersonatedBy) {
    try {
      await auth.api.stopImpersonating({ headers: requestHeaders });
    } catch (error) {
      console.error(
        "Failed to stop existing impersonation before starting a new one.",
        error,
      );
    }
  }

  let impersonationSessionId: string | null = null;
  try {
    const impersonation = await auth.api.impersonateUser({
      body: { userId: target.id },
      headers: requestHeaders,
    });
    impersonationSessionId = impersonation.session?.id ?? null;
  } catch (error) {
    console.error("Failed to start impersonation.", error);
    return {
      ok: false,
      error: getUserSafeErrorMessage(
        error,
        "Couldn't start impersonation right now. Try again.",
      ),
    };
  }

  if (!impersonationSessionId) {
    // Better Auth always returns the created session. If that contract ever
    // changes, fail closed by removing any row for this admin/target pair.
    try {
      await db
        .delete(session)
        .where(
          and(
            eq(session.impersonatedBy, admin.id),
            eq(session.userId, target.id),
          ),
        );
    } catch (cleanupError) {
      console.error(
        "Failed to clean up an impersonation session with no returned id.",
        cleanupError,
      );
    }

    // Better Auth already wrote the impersonation cookies for this response;
    // expire them so the browser cannot keep a session whose row is gone.
    await clearAuthSessionCookies();

    return {
      ok: false,
      error: "Couldn't start impersonation right now. Try again.",
    };
  }

  // A demotion or suspension can commit while Better Auth creates the session.
  // Re-check under a row lock and revoke the new session if the actor lost
  // admin access, so a concurrent revocation cannot leave it active.
  const actorStillAdmin = await revokeImpersonationIfActorLostAdmin(
    admin.id,
    impersonationSessionId,
  );
  if (!actorStillAdmin) {
    // The session row is gone, but Better Auth's cookies for the target (and
    // the signed cookie cache) were already written to this response. Expire
    // them before returning, or the browser could keep acting as the target
    // until the cache payload lapses.
    await clearAuthSessionCookies();

    return {
      ok: false,
      error:
        "Your admin access changed while starting impersonation. Sign in again.",
    };
  }

  // Audit after the plugin call so the row only lands when the
  // session swap actually happened. Failure here leaves the
  // impersonation session in place without an audit row — log loudly
  // so operations can reconcile; do NOT roll back the session because
  // the admin is already acting as the target at this point.
  try {
    await writeAdminAuditLog({
      context: auditContext,
      action: "impersonation.start",
      targetType: "user",
      targetId: target.id,
      metadata: {
        targetEmail: target.email,
        targetName: target.name,
      },
    });
  } catch (error) {
    console.error(
      "Failed to write impersonation.start admin audit log. " +
        "The impersonation session is active but the audit trail is " +
        "incomplete. Backfill may be required.",
      error,
    );
  }

  revalidateImpersonationTags();

  return {
    ok: true,
    message: `Impersonating ${target.email}.`,
  };
}

/**
 * Stop an active impersonation session (Req 8.3). Flow:
 *
 * - When there is no session at all, return an error envelope (the
 *   caller isn't signed in, let alone impersonating).
 * - When the session is NOT an impersonation session, return a no-op
 *   success (Req 8.3: "no-op when not impersonating"). This keeps the
 *   "Stop Impersonating" button idempotent from a UX perspective — a
 *   stale banner will resolve itself without erroring.
 * - Otherwise, resolve the originating admin (via
 *   `session.impersonatedBy`), call `auth.api.stopImpersonating({
 *   headers })` to restore the admin session cookie, and write the
 *   `impersonation.stop` audit row using the ORIGINATING admin as the
 *   audit actor. `requireAdminUser` deliberately is NOT called here:
 *   during impersonation the active user is the target, which would
 *   fail the admin-role check; the session cookie itself is the
 *   authorization signal (Req 8.3 explicitly says no password prompt).
 *
 * The audit row records `impersonatedUserId` so the admin audit feed
 * shows which user the admin was acting as when they stopped.
 */
export async function stopImpersonationAction(): Promise<AdminActionResult> {
  const authSession = await getOptionalSession();

  if (!authSession) {
    return { ok: false, error: "You're not signed in." };
  }

  // Req 8.3 — no-op when not impersonating. Return a success envelope
  // so the UI's Stop button can always be safely clicked.
  if (!authSession.session?.impersonatedBy) {
    return { ok: true, message: "Not impersonating." };
  }

  const impersonatedUser: AuthUser = authSession.user;
  const originatingAdmin = await resolveImpersonatingAdmin(authSession);

  if (!originatingAdmin) {
    // The admin user id on the session is stale (deleted mid-session).
    // Best-effort: still try to end the impersonation so the caller
    // isn't stuck in a broken session, but we can't produce a useful
    // audit row without the admin's identity.
    try {
      await auth.api.stopImpersonating({ headers: await headers() });
    } catch (error) {
      console.error(
        "Failed to stop impersonation after losing admin context.",
        error,
      );
      return {
        ok: false,
        error: "Couldn't stop impersonation right now. Try again.",
      };
    }

    revalidateImpersonationTags();

    return {
      ok: true,
      message: "Stopped impersonating.",
    };
  }

  const auditContext: AdminAuditContext = {
    adminUserId: originatingAdmin.adminUserId,
    adminEmail: originatingAdmin.adminEmail,
    // Tag the row with the user we WERE impersonating so the audit
    // feed reads "<admin> stopped impersonating <target>".
    impersonatedUserId: impersonatedUser.id,
  };

  try {
    await auth.api.stopImpersonating({ headers: await headers() });
  } catch (error) {
    console.error("Failed to stop impersonation.", error);
    return {
      ok: false,
      error: getUserSafeErrorMessage(
        error,
        "Couldn't stop impersonation right now. Try again.",
      ),
    };
  }

  // Audit after the plugin call so the row only lands when the
  // session swap actually happened. Same tradeoff as `start` — a
  // failure here leaves the admin session restored without an audit
  // entry; log loudly so operations can reconcile.
  try {
    await writeAdminAuditLog({
      context: auditContext,
      action: "impersonation.stop",
      targetType: "user",
      targetId: impersonatedUser.id,
      metadata: {
        impersonatedUserId: impersonatedUser.id,
        impersonatedEmail: impersonatedUser.email,
      },
    });
  } catch (error) {
    console.error(
      "Failed to write impersonation.stop admin audit log. " +
        "The impersonation session was ended but the audit trail is " +
        "incomplete. Backfill may be required.",
      error,
    );
  }

  revalidateImpersonationTags();

  return {
    ok: true,
    message: `Stopped impersonating ${impersonatedUser.email}.`,
  };
}
