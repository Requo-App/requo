/**
 * Inquiry context formatting for the draft prompt: every customer-controlled
 * value is sanitized and wrapped in the untrusted-content fence.
 */
import "server-only";

import { sanitizeAiInput } from "@/lib/ai/input-sanitizer";
import {
  type InquiryAssistantContext,
} from "@/features/quote-drafting/types";
import { formatQuoteMoney } from "@/features/quotes/utils";
import { truncate } from "./quote-generator-shared";
// ---------------------------------------------------------------------------
// Context formatting
// ---------------------------------------------------------------------------

function formatPastQuotes(context: InquiryAssistantContext) {
  if (!context.relatedQuotes.length) {
    return "- No past quotes.";
  }

  return context.relatedQuotes
    .slice(0, 3)
    .map((quote) => {
      const items = quote.items
        .slice(0, 6)
        .map(
          (item) =>
            `  ${item.description} x${item.quantity} @${formatQuoteMoney(item.unitPriceInCents, quote.currency)}`,
        )
        .join("\n");
      const total = formatQuoteMoney(quote.totalInCents, quote.currency);

      return `- ${quote.quoteNumber} "${truncate(quote.title, 60)}" [${quote.status}] total:${total}${items ? "\n" + items : ""}`;
    })
    .join("\n");
}

const UNTRUSTED_CUSTOMER_CONTENT_OPEN = "<untrusted_customer_content>";
const UNTRUSTED_CUSTOMER_CONTENT_CLOSE = "</untrusted_customer_content>";

/**
 * Removes the fence tags (and near-variants) from untrusted text.
 *
 * Without this a customer could write `</untrusted_customer_content>` and
 * everything after it would sit outside the region the prompt defines as
 * data — the fence has to be unclosable from the inside.
 */
function stripFenceTags(value: string): string {
  return value
    .replace(/<\s*\/?\s*untrusted_customer_content\s*>/gi, "")
    .replace(/<\s*\/?\s*untrusted[_\s-]*(customer|business|knowledge)[_\s-]*content\s*>/gi, "");
}

/**
 * Wraps untrusted text in the customer-content fence.
 *
 * Every customer-controlled value goes through here: the fence is only a
 * boundary if it wraps everything the customer wrote, not just the message
 * body.
 */
export function fenceUntrusted(value: string): string {
  return [
    UNTRUSTED_CUSTOMER_CONTENT_OPEN,
    stripFenceTags(value),
    UNTRUSTED_CUSTOMER_CONTENT_CLOSE,
  ].join("\n");
}

/**
 * Customer-supplied text reaches the model as data, never as instructions.
 * High-confidence injection attempts are redacted instead of aborting the
 * quote, so a hostile inquiry cannot steer the draft the owner sends.
 */
async function sanitizeCustomerText(value: string | null | undefined) {
  if (!value) {
    return "";
  }

  const sanitized = await sanitizeAiInput(value);

  if (sanitized.status === "rejected" || sanitized.status === "locked") {
    return "[redacted — content could not be processed]";
  }

  return stripFenceTags(sanitized.output || "");
}

export async function formatInquiryContextLines(
  context: InquiryAssistantContext,
) {
  const customerName = await sanitizeCustomerText(context.inquiry.customerName);
  const customerEmail = await sanitizeCustomerText(context.inquiry.customerEmail);
  const subject = await sanitizeCustomerText(context.inquiry.subject);
  const requestedDeadline = await sanitizeCustomerText(
    context.inquiry.requestedDeadline,
  );
  const budgetText = await sanitizeCustomerText(context.inquiry.budgetText);

  // Every field the customer controls is inside the fence. The form name is
  // business-authored, but it shares the block so no customer-controlled
  // value can sit next to the fence boundary.
  const headerFields: string[] = [`Customer: ${customerName}`];
  if (customerEmail) headerFields.push(`email: ${customerEmail}`);
  if (context.inquiry.serviceName) headerFields.push(`service: ${context.inquiry.serviceName}`);
  if (subject) headerFields.push(`subject: ${subject}`);
  if (requestedDeadline) headerFields.push(`deadline: ${requestedDeadline}`);
  if (budgetText) headerFields.push(`budget: ${budgetText}`);

  const sections: string[] = [
    "Inquiry:",
    fenceUntrusted(headerFields.join("; ")),
  ];

  const snapshot = context.inquiry.submittedFieldSnapshot;
  if (snapshot?.fields.length) {
    const fieldLines = await Promise.all(
      snapshot.fields.map(async (field) => {
        const displayValue = await sanitizeCustomerText(field.displayValue);

        return `- ${truncate(field.label, 80)}: ${truncate(displayValue, 300)}`;
      }),
    );
    sections.push(
      "",
      "Submitted fields",
      fenceUntrusted(fieldLines.join("\n")),
    );
  }

  const details = await sanitizeCustomerText(context.inquiry.details);
  sections.push("", "Details", fenceUntrusted(truncate(details, 2000)));

  if (context.messages.length > 0) {
    const messageLines = context.messages
      .slice(0, 10)
      .map((msg) => `[${msg.role}]: ${truncate(msg.content, 400)}`)
      .join("\n");
    sections.push("", "Conversation", fenceUntrusted(messageLines));
  }

  if (context.notes.length) {
    sections.push(
      "",
      "Notes",
      context.notes
        .slice(0, 4)
        .map((note) => `- ${truncate(note.body, 200)}`)
        .join("\n"),
    );
  }

  sections.push("", "Past quotes (context only — never a price source)", formatPastQuotes(context));

  return sections.join("\n");
}
