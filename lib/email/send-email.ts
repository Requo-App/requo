import "server-only";

import { emailProviders as defaultEmailProviders } from "@/lib/email/providers";
import {
  classifyEmailError,
  EmailProviderError,
  EmailSendError,
  wrapEmailProviderError,
} from "@/lib/email/errors";
import type {
  EmailProvider,
  SendEmailInput,
  SendEmailResult,
} from "@/lib/email/types";
import { ensureCorrelationId } from "@/lib/observability/correlation";

import { normalizeSendEmailInput } from "./send-email-normalize";
import {
  createOrClaimOutbox,
  logAttempt,
  markOutboxFailed,
  markOutboxSent,
  recordAttempt,
} from "./send-email-outbox";

type SendEmailOptions = {
  providers?: EmailProvider[];
};

export async function sendEmailWithFallback(
  input: SendEmailInput,
  options: SendEmailOptions = {},
): Promise<SendEmailResult> {
  // Email is sent from route boundaries and from server actions. Reuse the
  // request/job correlation ID when one exists; otherwise give the send its
  // own so every provider attempt can still be joined.
  return ensureCorrelationId("email", () =>
    sendEmailWithFallbackInternal(input, options),
  );
}

async function sendEmailWithFallbackInternal(
  input: SendEmailInput,
  options: SendEmailOptions,
): Promise<SendEmailResult> {
  const normalizedInput = normalizeSendEmailInput(input);
  const claim = await createOrClaimOutbox(normalizedInput);

  if ("existingSentResult" in claim) {
    logAttempt("info", "email.send.skipped_sent", {
      emailOutboxId: claim.outboxId,
      idempotencyKey: normalizedInput.idempotencyKey,
      provider: claim.existingSentResult.provider,
      recipientCount: normalizedInput.to.length,
      emailType: normalizedInput.emailType,
    });
    return claim.existingSentResult;
  }

  const providers = (options.providers ?? defaultEmailProviders).filter(
    (provider) => provider.isConfigured(),
  );

  if (!providers.length) {
    const message = "Email delivery is not configured.";
    await markOutboxFailed(claim.id, "failed", message);
    throw new EmailSendError(message, "email_not_configured");
  }

  let lastRetryableError: EmailProviderError | null = null;

  for (const provider of providers) {
    logAttempt("info", "email.provider.attempt_started", {
      emailOutboxId: claim.id,
      provider: provider.name,
      idempotencyKey: normalizedInput.idempotencyKey,
      recipientCount: normalizedInput.to.length,
      emailType: normalizedInput.emailType,
    });

    try {
      const result = await provider.send(normalizedInput);

      await recordAttempt({
        emailOutboxId: claim.id,
        provider: provider.name,
        result,
        retryable: false,
      });
      await markOutboxSent(claim.id, result);

      logAttempt("info", "email.provider.accepted", {
        emailOutboxId: claim.id,
        provider: provider.name,
        idempotencyKey: normalizedInput.idempotencyKey,
        providerMessageId: result.providerMessageId,
        recipientCount: normalizedInput.to.length,
        emailType: normalizedInput.emailType,
      });

      return result;
    } catch (error) {
      const providerError =
        error instanceof EmailProviderError
          ? error
          : wrapEmailProviderError(provider.name, error);
      const classification = classifyEmailError(providerError);

      await recordAttempt({
        emailOutboxId: claim.id,
        provider: provider.name,
        error: {
          code: classification.code,
          message: classification.message,
        },
        retryable: classification.retryable,
      });

      logAttempt("warn", "email.provider.attempt_failed", {
        emailOutboxId: claim.id,
        provider: provider.name,
        idempotencyKey: normalizedInput.idempotencyKey,
        statusCode: classification.statusCode,
        errorCode: classification.code,
        retryable: classification.retryable,
        ambiguous: classification.ambiguous,
        recipientCount: normalizedInput.to.length,
        emailType: normalizedInput.emailType,
      });

      if (classification.ambiguous) {
        await markOutboxFailed(claim.id, "unknown", classification.message);
        throw new EmailSendError(
          "Email delivery status is unknown. Check provider logs before retrying.",
          "email_delivery_unknown",
        );
      }

      if (!classification.retryable) {
        await markOutboxFailed(claim.id, "failed", classification.message);
        throw new EmailSendError(
          classification.message,
          "email_delivery_rejected",
        );
      }

      lastRetryableError = providerError;
    }
  }

  const message =
    lastRetryableError?.message ??
    "All configured email providers failed to accept the message.";

  await markOutboxFailed(claim.id, "failed", message);
  throw new EmailSendError(message, "email_delivery_failed");
}

