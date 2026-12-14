/** Account transactional emails: magic link, password reset, verification, member invites. */

import { renderBusinessMemberInviteEmail } from "@/emails/templates/business-member-invite";
import { renderEmailVerificationEmail } from "@/emails/templates/email-verification";
import { renderMagicLinkEmail } from "@/emails/templates/magic-link";
import { renderPasswordResetEmail } from "@/emails/templates/password-reset";
import { isEmailConfigured } from "@/lib/env";

import {
  getConfigurationError,
  getRecipientKey,
  getFallbackReplyTo,
  logDeliverySkipped,
  sendBrandedEmail,
} from "./transactional-shared";
import {
  hashIdempotencyPart,
  type SendBusinessMemberInviteEmailInput,
  type SendMagicLinkEmailInput,
  type SendPasswordResetEmailInput,
  type SendVerificationEmailInput,
} from "./transactional-shared";
export async function sendMagicLinkEmail({
  email,
  url,
  token,
}: SendMagicLinkEmailInput) {
  if (!isEmailConfigured) {
    logDeliverySkipped(
      "Email is not configured yet. Magic link email delivery was skipped.",
      "auth",
    );
    return;
  }

  const senderConfigurationError = getConfigurationError("auth");

  if (senderConfigurationError) {
    logDeliverySkipped(
      `Email sender is misconfigured. Magic link email delivery was skipped. ${senderConfigurationError}`,
      "auth",
    );
    return;
  }

  const template = renderMagicLinkEmail({ signInUrl: url });

  await sendBrandedEmail({
    emailType: "auth",
    to: email,
    replyTo: getFallbackReplyTo(),
    subject: template.subject,
    html: template.html,
    text: template.text,
    idempotencyKey: `auth:magic-link:${getRecipientKey(email)}:${hashIdempotencyPart(token)}`,
    metadata: {
      authEvent: "magic_link",
    },
    tags: {
      type: "auth",
      event: "magic_link",
    },
  });
}

export async function sendPasswordResetEmail({
  userId,
  email,
  name,
  url,
  token,
}: SendPasswordResetEmailInput) {
  if (!isEmailConfigured) {
    logDeliverySkipped(
      "Email is not configured yet. Password reset email delivery was skipped.",
      "auth",
    );
    return;
  }

  const senderConfigurationError = getConfigurationError("auth");

  if (senderConfigurationError) {
    logDeliverySkipped(
      `Email sender is misconfigured. Password reset email delivery was skipped. ${senderConfigurationError}`,
      "auth",
    );
    return;
  }

  const template = renderPasswordResetEmail({
    name,
    resetUrl: url,
  });

  await sendBrandedEmail({
    emailType: "auth",
    to: email,
    replyTo: getFallbackReplyTo(),
    subject: template.subject,
    html: template.html,
    text: template.text,
    idempotencyKey: `auth:password-reset:${userId}:${hashIdempotencyPart(token)}`,
    userId,
    metadata: {
      userId,
      authEvent: "password_reset",
    },
    tags: {
      type: "auth",
      event: "password_reset",
    },
  });
}

export async function sendVerificationEmail({
  userId,
  email,
  name,
  token,
  url,
}: SendVerificationEmailInput) {
  if (!isEmailConfigured) {
    throw new Error("Email verification delivery is not configured yet.");
  }

  const senderConfigurationError = getConfigurationError("auth");

  if (senderConfigurationError) {
    throw new Error(senderConfigurationError);
  }

  const template = renderEmailVerificationEmail({
    name,
    verificationUrl: url,
  });

  await sendBrandedEmail({
    emailType: "auth",
    to: email,
    replyTo: getFallbackReplyTo(),
    subject: template.subject,
    html: template.html,
    text: template.text,
    idempotencyKey: `auth:email-verification:${userId}:${hashIdempotencyPart(token)}`,
    userId,
    metadata: {
      userId,
      authEvent: "email_verification",
    },
    tags: {
      type: "auth",
      event: "email_verification",
    },
  });
}

export async function sendBusinessMemberInviteEmail({
  inviteId,
  token,
  email,
  businessName,
  inviterName,
  role,
  inviteUrl,
  businessId,
  userId,
}: SendBusinessMemberInviteEmailInput) {
  if (!isEmailConfigured) {
    logDeliverySkipped(
      "Email is not configured yet. Business member invite delivery was skipped.",
      "system",
    );
    return false;
  }

  const senderConfigurationError = getConfigurationError("system");

  if (senderConfigurationError) {
    logDeliverySkipped(
      `Email sender is misconfigured. Business member invite delivery was skipped. ${senderConfigurationError}`,
      "system",
    );
    return false;
  }

  const template = renderBusinessMemberInviteEmail({
    businessName,
    inviterName,
    role,
    inviteUrl,
  });

  await sendBrandedEmail({
    emailType: "system",
    to: email,
    replyTo: getFallbackReplyTo(),
    subject: template.subject,
    html: template.html,
    text: template.text,
    idempotencyKey: `business-member-invite:${inviteId}:${hashIdempotencyPart(token)}:${getRecipientKey(email)}`,
    businessId,
    userId,
    metadata: {
      inviteId,
      businessId,
      role,
    },
    tags: {
      type: "system",
      event: "business_member_invite",
    },
  });

  return true;
}

