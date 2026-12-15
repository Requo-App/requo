/**
 * Admin email actions: force-verify email and retry email send.
 */
"use server";

import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";

import { requireAdminUser } from "@/features/admin/access";
import {
  runAdminMutationWithAudit,
  writeAdminAuditLog,
} from "@/features/admin/audit";
import {
  adminForceVerifyEmailSchema,
  adminRetryEmailSchema,
  type AdminForceVerifyEmailInput,
  type AdminRetryEmailInput,
} from "@/features/admin/schemas";
import type { AdminActionResult } from "@/features/admin/types";
import { buildEmailRetryInput, getEmailRetryBlockReason } from "@/features/admin/email-retry";
import { getUserSafeErrorMessage } from "@/lib/action-state";
import {
  adminAuditTag,
  adminDashboardTag,
  adminEmailsTag,
} from "@/lib/cache/admin-tags";
import { db } from "@/lib/db/client";
import {
  emailOutbox,
  user,
} from "@/lib/db/schema";
import { sendEmailWithFallback } from "@/lib/email";
import { EmailSendError } from "@/lib/email/errors";

import { loadTargetUserSummary, mapZodFieldErrors, guardAgainstSelfTarget, resolveAuditContext, processConfirmToken, revalidateUserManagementTags, fanOutAccountAuditLog } from "./mutations-shared";

/* ──────────────────────────────────────────────────────────────────────────
 * User management mutations (Req 4.1 – 4.7)
 * ────────────────────────────────────────────────────────────────────── */

/**
 * Force-verify a user's email (Req 4.1). Idempotent — runs the UPDATE
 * unconditionally so repeat invocations converge to `emailVerified = true`
 * without introducing a branch that could race.
 */
export async function forceVerifyEmailAction(
  input: AdminForceVerifyEmailInput,
): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminForceVerifyEmailSchema.safeParse(input);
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
    "user.force_verify_email",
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
        action: "user.force_verify_email",
        targetType: "user",
        targetId: target.id,
        metadata: {
          targetEmail: target.email,
        },
      },
      async (tx) => {
        await tx
          .update(user)
          .set({ emailVerified: true, updatedAt: new Date() })
          .where(eq(user.id, target.id));
      },
    );
  } catch (error) {
    console.error("Failed to force-verify user email.", error);
    return {
      ok: false,
      error: "We couldn't verify that email right now. Try again.",
    };
  }

  await fanOutAccountAuditLog(target.id, "account.email_force_verified", admin, {
    accountEmail: target.email,
  });

  revalidateUserManagementTags();

  return {
    ok: true,
    message: `Email verified for ${target.email}.`,
  };
}

/**
 * Retry a failed transactional email from its outbox row (support
 * recovery). Reuses the original idempotency key so the existing
 * claim/retry guards remain authoritative: `unknown` delivery, fresh
 * `sending` claims, and already-`sent` rows are refused. Auth emails are
 * refused because their stored body is redacted.
 *
 * The provider call cannot join the audit transaction (it is an external
 * side effect), so the audit row is written immediately after the attempt
 * with the outcome. A failed audit write never hides the delivery result
 * from the admin; it is logged for follow-up.
 */
export async function retryEmailAction(
  input: AdminRetryEmailInput,
): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminRetryEmailSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "We couldn't verify that request. Refresh and try again.",
      fieldErrors: mapZodFieldErrors(parsed.error.issues),
    };
  }

  const { emailId, confirmToken } = parsed.data;

  const tokenResult = await processConfirmToken(
    auditContext,
    confirmToken,
    "email.retry",
    emailId,
    "email",
  );
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const [row] = await db
    .select({
      businessId: emailOutbox.businessId,
      userId: emailOutbox.userId,
      type: emailOutbox.type,
      to: emailOutbox.to,
      cc: emailOutbox.cc,
      bcc: emailOutbox.bcc,
      from: emailOutbox.from,
      subject: emailOutbox.subject,
      html: emailOutbox.html,
      textBody: emailOutbox.textBody,
      status: emailOutbox.status,
      idempotencyKey: emailOutbox.idempotencyKey,
      metadata: emailOutbox.metadata,
    })
    .from(emailOutbox)
    .where(eq(emailOutbox.id, emailId))
    .limit(1);

  if (!row) {
    return { ok: false, error: "That email no longer exists." };
  }

  const blockReason = getEmailRetryBlockReason(row);
  if (blockReason) {
    return { ok: false, error: blockReason };
  }

  let provider: string | null = null;
  let failureMessage: string | null = null;
  let failureCode: string | null = null;

  try {
    const result = await sendEmailWithFallback(buildEmailRetryInput(row));
    provider = result.provider;
  } catch (error) {
    failureMessage =
      getUserSafeErrorMessage(
        error,
        "The email still couldn't be delivered. Check the provider status and try again.",
      ).slice(0, 500) ||
      "The email still couldn't be delivered. Check the provider status and try again.";
    failureCode = error instanceof EmailSendError ? error.code : null;
    console.error("Admin email retry failed.", error);
  }

  let auditFailure = false;

  try {
    await writeAdminAuditLog({
      context: auditContext,
      action: "email.retry",
      targetType: "email",
      targetId: emailId,
      metadata: {
        outcome: failureMessage ? "failed" : "sent",
        emailType: row.type,
        subject: row.subject,
        provider,
        ...(failureCode ? { errorCode: failureCode } : {}),
      },
    });
  } catch (error) {
    // A privileged retry must not look successful without its audit row.
    // Surface it so an operator can reconcile the attempt.
    auditFailure = true;
    console.error("Failed to write email.retry admin audit log.", error);
  }

  revalidateTag(adminEmailsTag(), "max");
  revalidateTag(adminAuditTag(), "max");
  revalidateTag(adminDashboardTag(), "max");

  if (failureMessage) {
    return { ok: false, error: failureMessage };
  }

  if (auditFailure) {
    return {
      ok: false,
      error:
        "The email was sent, but the audit record for this retry could not be written. Report this so the attempt can be reconciled.",
    };
  }

  return {
    ok: true,
    message: `Email retry accepted by ${provider ?? "the configured provider"}.`,
  };
}
