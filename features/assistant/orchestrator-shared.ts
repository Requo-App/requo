/** Assistant orchestrator shared types, copy, leak fragments, and per-step tool narrowing. */
/**
 * Assistant Orchestrator
 *
 * Coordinates the conversational assistant loop for business owners:
 * builds the system prompt from persisted history, invokes the LLM with
 * tools over the UI message stream transport, and manages telemetry.
 *
 * Ordering guarantee: the incoming user turn is persisted first and the
 * prompt is built from the conversation *after* that persist (the new turn
 * appended to the in-memory list), so the model always receives the user's
 * text — including on the first turn.
 */

import "server-only";

import {
  type RawChatAttachment,
} from "@/lib/ai/chat-attachments";
import type { PlanTier } from "@/lib/plans/plans";
import { assistantTools } from "@/features/assistant/tools";
import {
  loadOrCreateSession,
} from "@/features/assistant/session-service";

export type AssistantChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type RunAssistantParams = {
  businessId: string;
  businessName: string;
  businessSlug: string;
  userId: string;
  userRole: string;
  plan: PlanTier;
  businessTimezone?: string;
  /** Owner-authored Business Instructions shared with the public Agent. */
  businessInstructions?: string;
  sessionId?: string;
  messages: AssistantChatMessage[];
  /** Decoded attachment bytes for this turn only — parsed to text, never stored. */
  attachments?: RawChatAttachment[];
};

/**
 * Static instruction fragments used for output-leak filtering. Business
 * specifics (name, plan) are intentionally excluded so legitimate mentions
 * are never redacted; only the generic instruction envelope is guarded,
 * alongside the filter's built-in leakage patterns.
 */
export const PROMPT_LEAK_FRAGMENTS = [
  "You help business owners manage their inquiries, quotes, and operations",
  "High-Risk Operations",
  "Never send or change a status without confirmation",
  "You're a business operations assistant, not a general AI chatbot",
];

/** Surface copy when every candidate fails — plain language, no raw JSON. */
export const ASSISTANT_UNAVAILABLE_COPY =
  "The assistant is temporarily unavailable. Please try again in a minute. If this keeps happening, something is wrong on our side.";

/**
 * Narrow active tools per step: twelve schemas re-sent on each of five steps
 * is the single largest fixed cost on the surface with the tightest budget.
 * Early steps search, later steps act, the final step answers.
 */
const ASSISTANT_SEARCH_TOOLS = [
  "search_inquiries",
  "get_inquiry_stats",
  "search_quotes",
  "get_quote_stats",
  "search_customers",
  "get_conversion_analytics",
  "search_knowledge",
  "get_follow_up_stats",
] as const;

export function getActiveAssistantTools(stepNumber: number) {
  if (stepNumber <= 1) {
    return Object.fromEntries(
      Object.entries(assistantTools).filter(([name]) =>
        (ASSISTANT_SEARCH_TOOLS as readonly string[]).includes(name),
      ),
    );
  }
  return assistantTools;
}

/** Session as loaded/created by the session service (single source for its shape). */
export type LoadedAssistantSession = Awaited<
  ReturnType<typeof loadOrCreateSession>
>;
