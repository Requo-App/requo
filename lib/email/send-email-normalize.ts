/** Email send-input normalization: addresses, reply-to, metadata, stored body. */
import "server-only";

import { z } from "zod";

import {
  EmailSendError,
} from "@/lib/email/errors";
import {
  formatEmailAddress,
  getEmailSender,
  getEmailSenderConfigurationError,
  parseEmailAddress,
} from "@/lib/email/senders";
import type {
  NormalizedSendEmailInput,
  SendEmailInput,
} from "@/lib/email/types";

const emailAddressSchema = z.email();

function getAddressList(value: string | string[] | undefined, label: string) {
  if (!value) {
    return undefined;
  }

  const values = Array.isArray(value) ? value : [value];
  const normalized = values.map((address) => {
    const parsed = parseEmailAddress(address);

    if (!parsed || !emailAddressSchema.safeParse(parsed.email).success) {
      throw new EmailSendError(
        `${label} contains an invalid email address.`,
        "invalid_email_address",
      );
    }

    return formatEmailAddress(parsed);
  });

  return normalized.length > 0 ? normalized : undefined;
}

function requireAddressList(value: string | string[] | undefined) {
  const addresses = getAddressList(value, "to");

  if (!addresses?.length) {
    throw new EmailSendError("Email recipient is required.", "missing_to");
  }

  return addresses;
}

function getReplyTo(value: string | undefined) {
  if (!value) {
    return undefined;
  }

  const parsed = parseEmailAddress(value);

  if (!parsed || !emailAddressSchema.safeParse(parsed.email).success) {
    throw new EmailSendError(
      "Reply-to contains an invalid email address.",
      "invalid_reply_to",
    );
  }

  return formatEmailAddress(parsed);
}

function normalizeMetadata(metadata: Record<string, unknown> | undefined) {
  if (!metadata) {
    return {};
  }

  return JSON.parse(JSON.stringify(metadata)) as Record<string, unknown>;
}

export function normalizeSendEmailInput(input: SendEmailInput): NormalizedSendEmailInput {
  const emailType = input.emailType ?? "notification";
  const from = input.from ?? getEmailSender(emailType);
  const senderConfigurationError = getEmailSenderConfigurationError(
    emailType,
    from,
  );

  if (senderConfigurationError) {
    throw new EmailSendError(senderConfigurationError, "invalid_sender");
  }

  if (!input.subject.trim()) {
    throw new EmailSendError("Email subject is required.", "missing_subject");
  }

  if (!input.html.trim()) {
    throw new EmailSendError("Email HTML body is required.", "missing_html");
  }

  if (!input.idempotencyKey?.trim()) {
    throw new EmailSendError(
      "Email idempotency key is required.",
      "missing_idempotency_key",
    );
  }

  if (input.idempotencyKey.length > 256) {
    throw new EmailSendError(
      "Email idempotency key must be 256 characters or fewer.",
      "invalid_idempotency_key",
    );
  }

  return {
    ...input,
    to: requireAddressList(input.to),
    cc: getAddressList(input.cc, "cc"),
    bcc: getAddressList(input.bcc, "bcc"),
    from,
    subject: input.subject.trim(),
    html: input.html,
    text: input.text?.trim() ? input.text : undefined,
    replyTo: getReplyTo(input.replyTo),
    emailType,
    idempotencyKey: input.idempotencyKey.trim(),
    metadata: normalizeMetadata(input.metadata),
    businessId: input.businessId ?? null,
    userId: input.userId ?? null,
  };
}

export function getStoredBody(input: NormalizedSendEmailInput) {
  if (input.emailType !== "auth") {
    return {
      html: input.html,
      text: input.text,
    };
  }

  return {
    html: "[redacted auth email body]",
    text: input.text ? "[redacted auth email text]" : undefined,
  };
}
