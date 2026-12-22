/**
 * Shared transactional-email plumbing: send input types, idempotency-key
 * hashing, branded-send wrapper, and configuration/failure helpers.
 */
import { createHash } from "node:crypto";

import type {
  QuoteEmailTemplateStored,
} from "@/features/settings/email-templates";
import { EmailSendError } from "@/lib/email/errors";
import {
  getDefaultReplyToEmail,
  getEmailSender,
  getEmailSenderConfigurationError,
  normalizeEmailAddress,
} from "@/lib/email/senders";
import { sendEmailWithFallback } from "@/lib/email/send-email";
import type { EmailType, SendEmailInput } from "@/lib/email/types";
import type { BusinessMemberAssignableRole } from "@/lib/business-members";

export type SendPasswordResetEmailInput = {
  userId: string;
  email: string;
  name: string;
  url: string;
  token: string;
};

export type SendVerificationEmailInput = {
  userId: string;
  email: string;
  name: string;
  token: string;
  url: string;
};

export type SendMagicLinkEmailInput = {
  email: string;
  url: string;
  token: string;
};

export type SendBusinessMemberInviteEmailInput = {
  inviteId: string;
  token: string;
  email: string;
  businessName: string;
  inviterName: string;
  role: BusinessMemberAssignableRole;
  inviteUrl: string;
  businessId?: string | null;
  userId?: string | null;
};

export type SendQuoteEmailInput = {
  quoteId: string;
  updatedAt: Date;
  businessName: string;
  customerName: string;
  customerEmail: string | null;
  customerContactMethod?: string;
  customerContactHandle?: string;
  quoteNumber: string;
  version: number;
  title: string;
  publicQuoteUrl: string;
  currency: string;
  validUntil: string;
  subtotalInCents: number;
  discountInCents: number;
  taxInCents?: number;
  taxLabel?: string | null;
  totalInCents: number;
  notes?: string | null;
  emailSignature?: string | null;
  items: Array<{
    description: string;
    quantity: number;
    unitPriceInCents: number;
    lineTotalInCents: number;
  }>;
  templateOverrides?: QuoteEmailTemplateStored;
  replyToEmail?: string;
  businessId?: string | null;
  userId?: string | null;
};

export function hashIdempotencyPart(value: string) {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}

/** Normalized recipient for an idempotency key. */
export function getRecipientKey(email: string) {
  return normalizeEmailAddress(email) ?? email.trim().toLowerCase();
}

export function getFallbackReplyTo(preferred?: string) {
  return preferred ?? getDefaultReplyToEmail();
}

export function getConfigurationError(emailType: EmailType) {
  return getEmailSenderConfigurationError(emailType);
}

export function logDeliverySkipped(reason: string, emailType: EmailType) {
  console.warn(reason, { emailType });
}

export async function sendBrandedEmail(input: SendEmailInput) {
  await sendEmailWithFallback({
    ...input,
    from: input.from ?? getEmailSender(input.emailType ?? "notification"),
  });
}

export function getResendFromEmailConfigurationError(
  fromEmail = getEmailSender("quote"),
) {
  return getEmailSenderConfigurationError("quote", fromEmail);
}

export function getResendSendFailureMessage(error: unknown) {
  if (!(error instanceof Error)) {
    return null;
  }

  if (error.message.includes("domain is not verified")) {
    return "Email sender must use an address on a verified sending domain. Personal mailbox addresses belong in the reply-to setting instead.";
  }

  if (!(error instanceof EmailSendError)) {
    return null;
  }

  switch (error.code) {
    case "email_not_configured":
      return "Quote email delivery is unavailable right now. Configure email and try again.";
    case "email_delivery_unknown":
      return "We couldn't confirm whether the email was accepted. Check provider logs before retrying.";
    case "email_send_in_progress":
      return "That email is already being sent. Wait a moment before trying again.";
    case "email_delivery_rejected":
      return error.message;
    default:
      return null;
  }
}

