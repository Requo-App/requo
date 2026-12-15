"use server";

import { z } from "zod";

import { getSupportEmail } from "@/lib/config/identity";
import { sendEmailWithFallback } from "@/lib/email";
import { getEmailSender } from "@/lib/email/senders";
import { getOptionalSession } from "@/lib/auth/session";
import { assertPublicActionRateLimit } from "@/lib/public-action-rate-limit";
import {
  contactSupportTopicValues,
  getContactSupportTopicLabel,
} from "@/features/support/topics";

const contactSupportSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.email("Please enter a valid email address"),
  topic: z.enum(contactSupportTopicValues),
  message: z
    .string()
    .trim()
    .min(1, "Please describe what you need help with")
    .max(4000),
});

export type ContactSupportState = {
  success?: boolean;
  error?: string;
  fieldErrors?: {
    name?: string[];
    email?: string[];
    topic?: string[];
    message?: string[];
  };
};

export async function contactSupport(
  _prevState: ContactSupportState,
  formData: FormData,
): Promise<ContactSupportState> {
  const parsed = contactSupportSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    topic: formData.get("topic"),
    message: formData.get("message"),
  });

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;

    return {
      error: "Please check the form for errors.",
      fieldErrors: {
        name: fieldErrors.name,
        email: fieldErrors.email,
        topic: fieldErrors.topic,
        message: fieldErrors.message,
      },
    };
  }

  const { name, email, topic, message } = parsed.data;

  const allowed = await assertPublicActionRateLimit({
    action: "contact-support",
    scope: `contact-support:${email}`,
    limit: 3,
    windowMs: 15 * 60 * 1000,
    scopeLimit: 120,
    ipLimit: 20,
  });

  if (!allowed) {
    return {
      error: "You have sent a few requests already. Please try again later.",
    };
  }

  // Context is derived server-side. Never accept a client-supplied businessId
  // or membership claim as context for a support request.
  const session = await getOptionalSession();
  const signedInEmail = session?.user?.email ?? null;
  const topicLabel = getContactSupportTopicLabel(topic);

  try {
    await sendEmailWithFallback({
      to: getSupportEmail(),
      from: getEmailSender("support"),
      replyTo: email,
      subject: `Support request: ${topicLabel} from ${name}`,
      html: buildContactSupportEmail({
        name,
        email,
        topicLabel,
        message,
        signedInEmail,
      }),
      text: [
        `Support request: ${topicLabel}`,
        `Name: ${name}`,
        `Email: ${email}`,
        signedInEmail ? `Signed in as: ${signedInEmail}` : null,
        "",
        message,
      ]
        .filter((line) => line !== null)
        .join("\n"),
      emailType: "support",
      idempotencyKey: `contact-support:${email}:${Date.now()}`,
    });

    return { success: true };
  } catch (error) {
    console.error("Failed to send support request email:", error);

    return {
      error: "We could not send your message. Please try again or email support directly.",
    };
  }
}

function buildContactSupportEmail({
  name,
  email,
  topicLabel,
  message,
  signedInEmail,
}: {
  name: string;
  email: string;
  topicLabel: string;
  message: string;
  signedInEmail: string | null;
}) {
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 0;">
      <h2 style="font-size: 18px; font-weight: 600; margin: 0 0 20px;">New support request</h2>

      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <tr>
          <td style="padding: 8px 12px 8px 0; color: #6b7280; white-space: nowrap; vertical-align: top;">Name</td>
          <td style="padding: 8px 0; font-weight: 500;">${escapeHtml(name)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px 8px 0; color: #6b7280; white-space: nowrap; vertical-align: top;">Email</td>
          <td style="padding: 8px 0;"><a href="mailto:${escapeHtml(email)}" style="color: #2563eb;">${escapeHtml(email)}</a></td>
        </tr>
        <tr>
          <td style="padding: 8px 12px 8px 0; color: #6b7280; white-space: nowrap; vertical-align: top;">Topic</td>
          <td style="padding: 8px 0;">${escapeHtml(topicLabel)}</td>
        </tr>
        ${
          signedInEmail
            ? `<tr>
          <td style="padding: 8px 12px 8px 0; color: #6b7280; white-space: nowrap; vertical-align: top;">Signed in as</td>
          <td style="padding: 8px 0;">${escapeHtml(signedInEmail)}</td>
        </tr>`
            : ""
        }
      </table>

      <div style="margin-top: 20px; padding: 12px 16px; border-radius: 8px; background: #f6f6f7; font-size: 14px; line-height: 1.5; white-space: pre-wrap;">${escapeHtml(message)}</div>

      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0 16px;" />
      <p style="font-size: 12px; color: #9ca3af; margin: 0;">
        Reply directly to this email to respond to ${escapeHtml(name)}.
      </p>
    </div>
  `.trim();
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
