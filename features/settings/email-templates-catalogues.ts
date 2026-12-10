/** Email template kind catalogues (labels and descriptions). */
import type { EmailTemplateKind } from "./email-templates-types";

export const EMAIL_TEMPLATE_KINDS: readonly EmailTemplateKind[] = [
  "quote",
  "invoice",
  "follow-up",
] as const;

export const EMAIL_TEMPLATE_KIND_LABELS: Record<EmailTemplateKind, string> = {
  quote: "Quote email",
  invoice: "Invoice email",
  "follow-up": "Quote follow-up",
};

export const EMAIL_TEMPLATE_KIND_DESCRIPTIONS: Record<EmailTemplateKind, string> = {
  quote: "Sent with every quote delivered by Requo email.",
  invoice: "Sent with every invoice delivered by Requo email.",
  "follow-up": "Shared automatic nudge for sent quotes awaiting a response.",
};

// ---------------------------------------------------------------------------
// V2 block model
// ---------------------------------------------------------------------------

