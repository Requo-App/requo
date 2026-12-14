/** Email outbox persistence: claim, attempt recording, sent/failed marks, attempt logging. */
import "server-only";

import { and, eq, inArray, lt, or, sql } from "drizzle-orm";

import { newEntityId } from "@/lib/ids";
import {
  EmailSendError,
} from "@/lib/email/errors";
import type {
  EmailProviderName,
  NormalizedSendEmailInput,
  SendEmailResult,
} from "@/lib/email/types";
import { db } from "@/lib/db/client";
import { emailAttempts, emailOutbox } from "@/lib/db/schema";
import { logInfo, logWarn } from "@/lib/observability/logger";

import { getStoredBody } from "./send-email-normalize";

const STALE_SENDING_MS = 10 * 60 * 1000;
type EmailOutboxRow = typeof emailOutbox.$inferSelect;

export function getExistingSentResult(row: EmailOutboxRow): SendEmailResult | null {
  if (
    row.status !== "sent" ||
    !row.provider ||
    !row.providerMessageId
  ) {
    return null;
  }

  return {
    provider: row.provider,
    providerMessageId: row.providerMessageId,
    status: "queued",
  };
}

export async function findOutboxByKey(idempotencyKey: string) {
  const [row] = await db
    .select()
    .from(emailOutbox)
    .where(eq(emailOutbox.idempotencyKey, idempotencyKey))
    .limit(1);

  return row ?? null;
}

export async function findSuccessfulAttempt(emailOutboxId: string) {
  const [attempt] = await db
    .select()
    .from(emailAttempts)
    .where(
      and(
        eq(emailAttempts.emailOutboxId, emailOutboxId),
        eq(emailAttempts.status, "success"),
      ),
    )
    .limit(1);

  return attempt ?? null;
}

export async function createOrClaimOutbox(input: NormalizedSendEmailInput) {
  const now = new Date();
  const staleBefore = new Date(now.getTime() - STALE_SENDING_MS);
  const storedBody = getStoredBody(input);
  const [created] = await db
    .insert(emailOutbox)
    .values({
      id: newEntityId(),
      businessId: input.businessId,
      userId: input.userId,
      type: input.emailType,
      to: input.to,
      cc: input.cc ?? null,
      bcc: input.bcc ?? null,
      from: input.from,
      subject: input.subject,
      html: storedBody.html,
      textBody: storedBody.text ?? null,
      status: "sending",
      idempotencyKey: input.idempotencyKey,
      metadata: input.metadata,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing({
      target: emailOutbox.idempotencyKey,
    })
    .returning();

  if (created) {
    return created;
  }

  const existing = await findOutboxByKey(input.idempotencyKey);
  const sentResult = existing ? getExistingSentResult(existing) : null;

  if (existing && sentResult) {
    return { existingSentResult: sentResult, outboxId: existing.id };
  }

  if (!existing) {
    throw new EmailSendError(
      "Email outbox record could not be created.",
      "email_outbox_unavailable",
    );
  }

  const successfulAttempt = await findSuccessfulAttempt(existing.id);

  if (successfulAttempt?.providerMessageId) {
    const recoveredResult = {
      provider: successfulAttempt.provider,
      providerMessageId: successfulAttempt.providerMessageId,
      status: "queued" as const,
    };
    await markOutboxSent(existing.id, recoveredResult);

    return {
      existingSentResult: recoveredResult,
      outboxId: existing.id,
    };
  }

  if (existing.status === "unknown") {
    throw new EmailSendError(
      "Email delivery status is unknown. Check provider logs before retrying.",
      "email_delivery_unknown",
    );
  }

  const [claimed] = await db
    .update(emailOutbox)
    .set({
      businessId: input.businessId,
      userId: input.userId,
      type: input.emailType,
      to: input.to,
      cc: input.cc ?? null,
      bcc: input.bcc ?? null,
      from: input.from,
      subject: input.subject,
      html: storedBody.html,
      textBody: storedBody.text ?? null,
      status: "sending",
      provider: null,
      providerMessageId: null,
      lastError: null,
      metadata: input.metadata,
      updatedAt: now,
      sentAt: null,
    })
    .where(
      and(
        eq(emailOutbox.id, existing.id),
        or(
          inArray(emailOutbox.status, ["pending", "failed"]),
          and(
            eq(emailOutbox.status, "sending"),
            lt(emailOutbox.updatedAt, staleBefore),
          ),
        ),
      ),
    )
    .returning();

  if (!claimed) {
    throw new EmailSendError(
      "Email delivery is already in progress for this idempotency key.",
      "email_send_in_progress",
    );
  }

  return claimed;
}

export async function recordAttempt({
  emailOutboxId,
  provider,
  result,
  error,
  retryable,
}: {
  emailOutboxId: string;
  provider: EmailProviderName;
  result?: SendEmailResult;
  error?: { code: string | null; message: string };
  retryable: boolean;
}) {
  await db.insert(emailAttempts).values({
    id: newEntityId(),
    emailOutboxId,
    provider,
    status: result ? "success" : "failed",
    providerMessageId: result?.providerMessageId ?? null,
    errorCode: error?.code ?? null,
    errorMessage: error?.message ? error.message.slice(0, 1000) : null,
    retryable,
    createdAt: new Date(),
  });

  await db
    .update(emailOutbox)
    .set({
      attempts: sql`${emailOutbox.attempts} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(emailOutbox.id, emailOutboxId));
}

export async function markOutboxSent(
  emailOutboxId: string,
  result: SendEmailResult,
) {
  const now = new Date();

  await db
    .update(emailOutbox)
    .set({
      status: "sent",
      provider: result.provider,
      providerMessageId: result.providerMessageId,
      lastError: null,
      updatedAt: now,
      sentAt: now,
    })
    .where(eq(emailOutbox.id, emailOutboxId));
}

export async function markOutboxFailed(
  emailOutboxId: string,
  status: "failed" | "unknown",
  errorMessage: string,
) {
  await db
    .update(emailOutbox)
    .set({
      status,
      lastError: errorMessage.slice(0, 1000),
      updatedAt: new Date(),
    })
    .where(eq(emailOutbox.id, emailOutboxId));
}

export function logAttempt(
  level: "info" | "warn",
  event: string,
  details: Record<string, unknown>,
) {
  const payload = {
    ...details,
    recipientCount:
      typeof details.recipientCount === "number"
        ? details.recipientCount
        : undefined,
  };

  if (level === "info") {
    logInfo(event, payload);
    return;
  }

  logWarn(event, payload);
}
