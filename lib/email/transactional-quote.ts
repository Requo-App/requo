/** Quote transactional emails: initial send and discussion replies. */

import { renderQuoteEmail } from "@/emails/templates/quote-email";
import { renderQuoteDiscussionReplyEmail } from "@/emails/templates/quote-discussion-reply";
import { isEmailConfigured } from "@/lib/env";

import {
  getConfigurationError,
  getRecipientKey,
  getFallbackReplyTo,
  logDeliverySkipped,
  sendBrandedEmail,
} from "./transactional-shared";
import type { SendQuoteEmailInput } from "./transactional-shared";
export async function sendQuoteEmail({
  quoteId,
  updatedAt,
  businessName,
  customerName,
  customerEmail,
  quoteNumber,
  version,
  title,
  publicQuoteUrl,
  currency,
  validUntil,
  subtotalInCents,
  discountInCents,
  taxInCents,
  taxLabel,
  totalInCents,
  notes,
  emailSignature,
  items,
  templateOverrides,
  replyToEmail,
  businessId,
  userId,
}: SendQuoteEmailInput) {
  if (!customerEmail) {
    return;
  }

  if (!isEmailConfigured) {
    throw new Error("Quote delivery email is not configured yet.");
  }

  const senderConfigurationError = getConfigurationError("quote");

  if (senderConfigurationError) {
    throw new Error(senderConfigurationError);
  }

  const template = renderQuoteEmail({
    businessName,
    customerName,
    quoteNumber,
    title,
    publicQuoteUrl,
    currency,
    validUntil,
    subtotalInCents,
    discountInCents,
    taxInCents,
    taxLabel,
    totalInCents,
    notes,
    emailSignature,
    items,
    templateOverrides,
  });

  await sendBrandedEmail({
    emailType: "quote",
    to: customerEmail,
    replyTo: getFallbackReplyTo(replyToEmail),
    subject: template.subject,
    html: template.html,
    text: template.text,
    idempotencyKey: `quote:${quoteId}:v${version}:sent:${getRecipientKey(customerEmail)}`,
    businessId,
    userId,
    metadata: {
      quoteId,
      quoteNumber,
      version,
      businessId,
      updatedAt: updatedAt.toISOString(),
    },
    tags: {
      type: "quote",
      event: "quote_sent",
    },
  });
}

export async function sendQuoteDiscussionReplyEmail({
  discussionId,
  messageId,
  businessId,
  businessName,
  customerName,
  customerEmail,
  quoteNumber,
  replyPreview,
  publicQuoteUrl,
}: {
  discussionId: string;
  messageId: string;
  businessId: string;
  businessName: string;
  customerName: string;
  customerEmail: string | null;
  quoteNumber: string;
  replyPreview: string;
  publicQuoteUrl: string;
}): Promise<boolean> {
  if (!customerEmail) {
    return false;
  }

  if (!isEmailConfigured) {
    logDeliverySkipped(
      "Email is not configured yet. Quote discussion reply delivery was skipped.",
      "quote",
    );
    return false;
  }

  const senderConfigurationError = getConfigurationError("quote");

  if (senderConfigurationError) {
    throw new Error(senderConfigurationError);
  }

  const template = renderQuoteDiscussionReplyEmail({
    businessName,
    customerName,
    quoteNumber,
    replyPreview,
    publicQuoteUrl,
  });

  await sendBrandedEmail({
    emailType: "quote",
    to: customerEmail,
    replyTo: getFallbackReplyTo(),
    subject: template.subject,
    html: template.html,
    text: template.text,
    idempotencyKey: `quote-discussion:${discussionId}:${messageId}:${getRecipientKey(customerEmail)}`,
    businessId,
    metadata: {
      discussionId,
      quoteNumber,
      businessId,
    },
    tags: {
      type: "quote",
      event: "quote_discussion_reply",
    },
  });

  return true;
}

