/** Inquiry acknowledgment email. */

import { renderInquiryAcknowledgmentEmail } from "@/emails/templates/inquiry-acknowledgment";
import { isEmailConfigured } from "@/lib/env";

import {
  getConfigurationError,
  getRecipientKey,
  getFallbackReplyTo,
  logDeliverySkipped,
  sendBrandedEmail,
} from "./transactional-shared";
export async function sendInquiryAcknowledgmentEmail({
  inquiryId,
  businessId,
  businessName,
  customerEmail,
  customerName,
  serviceCategory: serviceName,
  details,
  replyToEmail,
}: {
  inquiryId: string;
  businessId: string;
  businessName: string;
  customerEmail: string;
  customerName: string;
  serviceCategory: string;
  details?: string;
  replyToEmail?: string;
}) {
  if (!isEmailConfigured) {
    logDeliverySkipped(
      "Email is not configured yet. Inquiry acknowledgment email delivery was skipped.",
      "inquiry",
    );
    return;
  }

  const senderConfigurationError = getConfigurationError("inquiry");

  if (senderConfigurationError) {
    logDeliverySkipped(
      `Email sender is misconfigured. Inquiry acknowledgment email delivery was skipped. ${senderConfigurationError}`,
      "inquiry",
    );
    return;
  }

  const template = renderInquiryAcknowledgmentEmail({
    businessName,
    customerName,
    serviceCategory: serviceName,
    details,
  });

  await sendBrandedEmail({
    emailType: "inquiry",
    to: customerEmail,
    replyTo: getFallbackReplyTo(replyToEmail),
    subject: template.subject,
    html: template.html,
    idempotencyKey: `inquiry:${inquiryId}:ack:${getRecipientKey(customerEmail)}`,
    businessId,
    metadata: {
      inquiryId,
      businessId,
      serviceCategory: serviceName,
    },
    tags: {
      type: "inquiry",
      event: "inquiry_acknowledgment",
    },
  });
}

/**
 * Verticalization P1/P2 customer emails. Same record+version+transition
 * content on retry (idempotent): the idempotency key pins the exact version,
 * so re-sends are safe.
 */
