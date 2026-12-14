/** Invoice transactional email. */

import type {
  InvoiceEmailTemplateStored,
} from "@/features/settings/email-templates";
import { renderInvoiceEmail } from "@/emails/templates/invoice-email";
import { isEmailConfigured } from "@/lib/env";

import {
  getConfigurationError,
  getRecipientKey,
  getFallbackReplyTo,
  sendBrandedEmail,
} from "./transactional-shared";
export async function sendInvoiceEmail({
  invoiceId,
  updatedAt,
  businessName,
  customerName,
  customerEmail,
  invoiceNumber,
  title,
  currency,
  issueDate,
  dueDate,
  subtotalInCents,
  discountInCents,
  taxInCents,
  taxLabel,
  totalInCents,
  balanceInCents,
  notes,
  paymentTerms,
  emailSignature,
  items,
  templateOverrides,
  replyToEmail,
  businessId,
  userId,
}: {
  invoiceId: string;
  updatedAt: Date;
  businessName: string;
  customerName: string;
  customerEmail: string | null;
  invoiceNumber: string;
  title: string;
  currency: string;
  issueDate: string;
  dueDate: string;
  subtotalInCents: number;
  discountInCents: number;
  taxInCents?: number;
  taxLabel?: string | null;
  totalInCents: number;
  balanceInCents: number;
  notes?: string | null;
  paymentTerms?: string | null;
  emailSignature?: string | null;
  items: Array<{
    description: string;
    quantity: number;
    unitPriceInCents: number;
    lineTotalInCents: number;
  }>;
  templateOverrides?: InvoiceEmailTemplateStored;
  replyToEmail?: string;
  businessId?: string | null;
  userId?: string | null;
}) {
  if (!customerEmail) {
    return;
  }

  if (!isEmailConfigured) {
    throw new Error("Invoice delivery email is not configured yet.");
  }

  const senderConfigurationError = getConfigurationError("quote");

  if (senderConfigurationError) {
    throw new Error(senderConfigurationError);
  }

  const template = renderInvoiceEmail({
    businessName,
    customerName,
    invoiceNumber,
    title,
    currency,
    issueDate,
    dueDate,
    subtotalInCents,
    discountInCents,
    taxInCents,
    taxLabel,
    totalInCents,
    balanceInCents,
    notes,
    paymentTerms,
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
    idempotencyKey: `invoice:${invoiceId}:sent:${getRecipientKey(customerEmail)}`,
    businessId,
    userId,
    metadata: {
      invoiceId,
      invoiceNumber,
      businessId,
      updatedAt: updatedAt.toISOString(),
    },
    tags: {
      type: "invoice",
      event: "invoice_sent",
    },
  });
}

