/** Pure helpers for the public agent chat surface: session keys, tool labels, turn grouping, proposal extraction, error copy, and proposal cleaning. */

import {
  getToolName,
  isToolUIPart,
  type UIMessage,
} from "ai";

import {
  collapseAttachmentBlocksForDisplay,
} from "@/components/shared/chat/attachment-text";
import {
  type ProposalValues,
} from "@/features/agent/components/proposed-inquiry-card";
import type { ProposedInquiry } from "@/features/agent/types";

/** Where the visitor's own conversation token lives for the tab's lifetime. */
export function sessionKey(slug: string) {
  return `requo-agent-session:${slug}`;
}

/**
 * What the visitor is told while a tool runs.
 *
 * Deliberately plain-language and business-voiced: internal tool names and
 * arguments are never surfaced on the public surface, and there is no
 * expandable process view here (that belongs to the assistant).
 */
export const TOOL_LABELS: Record<string, string> = {
  search_knowledge: "Checking our information",
  get_business_info: "Checking business details",
  get_services: "Checking available services",
  propose_inquiry: "Putting your inquiry together",
};

export function toolLabel(toolName: string): string {
  return Object.hasOwn(TOOL_LABELS, toolName)
    ? TOOL_LABELS[toolName]
    : "Working on it";
}

// ---------------------------------------------------------------------------
// Turn grouping
// ---------------------------------------------------------------------------

export type Turn = { kind: "user" | "assistant"; id: string; text: string };

/**
 * Collapse the message list into rendered turns.
 *
 * Only prose reaches the visitor: tool traffic drives the status line while a
 * turn is in flight and then disappears. Consecutive assistant messages are
 * merged so a rehydrated transcript (one message per persisted row) reads the
 * same as a live one.
 */
export function toTurns(messages: UIMessage[]): Turn[] {
  const turns: Turn[] = [];

  for (const message of messages) {
    if (message.role !== "user" && message.role !== "assistant") continue;
    const text = collapseAttachmentBlocksForDisplay(
      (message.parts ?? [])
        .filter((part) => part.type === "text")
        .map((part) => (part.type === "text" ? part.text : ""))
        .join("")
        .trim(),
    );

    const last = turns[turns.length - 1];
    if (message.role === "assistant" && last?.kind === "assistant") {
      if (text) last.text = last.text ? `${last.text}\n\n${text}` : text;
      continue;
    }
    if (text) turns.push({ kind: message.role, id: message.id, text });
  }

  return turns;
}

/** The tool currently executing, if a turn is mid-flight. */
export function findActiveTool(messages: UIMessage[]): string | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    for (const part of messages[index].parts ?? []) {
      if (
        isToolUIPart(part) &&
        (part.state === "input-streaming" || part.state === "input-available")
      ) {
        return getToolName(part);
      }
    }
  }
  return null;
}

/**
 * The latest Proposed Inquiry from the live stream, if any.
 *
 * This is the first thing the customer surface renders from a tool part. The
 * surface deliberately strips all other tool traffic — the carve-out is
 * intentional and narrow: one tool, one card. A superseding proposal replaces
 * the old one (latest wins) rather than stacking a second card.
 */
export function findLatestProposal(messages: UIMessage[]): ProposedInquiry | null {
  let latest: ProposedInquiry | null = null;
  for (const message of messages) {
    for (const part of message.parts ?? []) {
      if (!isToolUIPart(part)) continue;
      if (getToolName(part) !== "propose_inquiry") continue;
      if (part.state !== "output-available") continue;
      const output = part.output as
        | { proposal?: ProposedInquiry; message?: string }
        | ProposedInquiry
        | null;
      if (!output || typeof output !== "object") continue;
      const proposal =
        "proposal" in output && output.proposal
          ? (output.proposal as ProposedInquiry)
          : (output as ProposedInquiry);
      if (
        proposal &&
        typeof proposal.id === "string" &&
        proposal.values &&
        typeof proposal.values === "object"
      ) {
        latest = proposal;
      }
    }
  }
  return latest;
}

/** Errors that mean the stored token can no longer be used. */
export function isSessionGone(message: string): boolean {
  return (
    message.includes("Invalid or expired session") ||
    message.includes("not enabled") ||
    message.includes("not available on this plan")
  );
}

/**
 * Map provider/raw errors to friendly copy. Provider JSON bodies, internal
 * model names, and the generic "An error occurred." never reach the
 * transcript — the visitor gets plain language plus the Inquiry form path.
 */
export function friendlyAgentError(message: string): string {
  const lower = message.toLowerCase();
  if (
    !message.trim() ||
    lower.includes("an error occurred") ||
    lower.includes("{") ||
    lower.includes("groq") ||
    lower.includes("gemini") ||
    lower.includes("openrouter") ||
    lower.includes("custom:") ||
    lower.includes("model") ||
    lower.includes("429") ||
    lower.includes("500") ||
    lower.includes("503")
  ) {
    return "Chat is temporarily unavailable. Please try again in a moment, or use the inquiry form so we can still reach you.";
  }
  return message;
}

export function cleanProposalForSend(values: ProposalValues): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {
    customerName: values.customerName.trim(),
    customerContactMethod: values.customerContactMethod.trim(),
    customerContactHandle: values.customerContactHandle.trim(),
    serviceSlug: values.serviceSlug.trim(),
    details: values.details.trim(),
  };
  const email = values.customerEmail?.trim();
  if (email) cleaned.customerEmail = email;
  const budget = values.budgetText?.trim();
  if (budget) cleaned.budgetText = budget;
  const deadline = values.requestedDeadline?.trim();
  if (deadline) cleaned.requestedDeadline = deadline;
  return cleaned;
}

export function cleanProposalForApproval(values: ProposalValues): Record<string, unknown> {
  return {
    customerName: values.customerName.trim(),
    ...(values.customerEmail?.trim()
      ? { customerEmail: values.customerEmail.trim() }
      : {}),
    customerContactMethod: values.customerContactMethod.trim(),
    customerContactHandle: values.customerContactHandle.trim(),
    serviceSlug: values.serviceSlug.trim(),
    details: values.details.trim(),
    ...(values.budgetText?.trim()
      ? { budgetText: values.budgetText.trim() }
      : {}),
    ...(values.requestedDeadline?.trim()
      ? { requestedDeadline: values.requestedDeadline.trim() }
      : {}),
  };
}
