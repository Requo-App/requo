"use client";

/** Pure helpers for the assistant chat surface: tool labels, friendly errors, and turn grouping. */

import { getToolName, isToolUIPart, type UIMessage } from "ai";

import {
  collapseAttachmentBlocksForDisplay,
} from "@/components/shared/chat/attachment-text";
import {
  type ToolStep,
} from "@/components/shared/chat/tool-process-disclosure";

/** Present-participle labels for the tools the assistant can run. */
export const TOOL_LABELS: Record<string, string> = {
  search_inquiries: "Searching inquiries",
  get_inquiry_stats: "Calculating inquiry stats",
  search_quotes: "Searching quotes",
  get_quote_stats: "Calculating quote stats",
  search_customers: "Searching customers",
  get_conversion_analytics: "Calculating conversion",
  search_knowledge: "Searching knowledge base",
  get_follow_up_stats: "Checking follow-ups",
  create_inquiry: "Creating inquiry",
  create_quote: "Creating quote",
  update_inquiry_status: "Preparing status change",
  send_quote: "Preparing to send quote",
};

export function toolLabel(toolName: string): string {
  return Object.hasOwn(TOOL_LABELS, toolName)
    ? TOOL_LABELS[toolName]
    : `Using ${toolName}`;
}

/**
 * Map provider/raw errors to plain language. Raw JSON bodies and the bare
 * "An error occurred." string never render — detail stays in the logs.
 */
export function friendlyAssistantError(message: string): string {
  const lower = (message || "").toLowerCase();
  if (
    !message.trim() ||
    lower.includes("an error occurred") ||
    lower.includes("{") ||
    lower.includes("groq") ||
    lower.includes("gemini") ||
    lower.includes("openrouter") ||
    lower.includes("model_not_found") ||
    lower.includes("429") ||
    lower.includes("500") ||
    lower.includes("503")
  ) {
    return "The assistant is temporarily unavailable. Please try again in a minute.";
  }
  return message;
}

// ---------------------------------------------------------------------------
// Turn grouping
// ---------------------------------------------------------------------------

/** A structured tool payload, as produced by `features/assistant/tools`. */
export type ToolPayload = {
  type?: string;
  summary?: string;
  confirmationId?: string;
};

export type TurnBlock =
  | { kind: "user"; id: string; text: string }
  | {
      kind: "assistant";
      id: string;
      text: string;
      steps: ToolStep[];
      cards: Array<{ key: string; result: ToolPayload }>;
    };

/**
 * Collapse the message list into rendered turns.
 *
 * Live streaming puts a reply's text and its tool calls on one assistant
 * message, while rehydrated history arrives as one synthetic assistant message
 * per persisted row. Grouping consecutive assistant messages makes both shapes
 * render identically: one reply, one tool disclosure, one copy button.
 */
export function toTurnBlocks(messages: UIMessage[]): TurnBlock[] {
  const blocks: TurnBlock[] = [];

  for (const message of messages) {
    if (message.role !== "user" && message.role !== "assistant") continue;
    const parts = message.parts ?? [];

    if (message.role === "user") {
      const text = collapseAttachmentBlocksForDisplay(
        parts
          .filter((part) => part.type === "text")
          .map((part) => (part.type === "text" ? part.text : ""))
          .join("")
          .trim(),
      );
      if (text) blocks.push({ kind: "user", id: message.id, text });
      continue;
    }

    const last = blocks[blocks.length - 1];
    const block: TurnBlock =
      last && last.kind === "assistant"
        ? last
        : { kind: "assistant", id: message.id, text: "", steps: [], cards: [] };
    if (block !== last) blocks.push(block);
    if (block.kind !== "assistant") continue;

    for (const part of parts) {
      if (part.type === "text" && part.text.trim()) {
        block.text = block.text ? `${block.text}\n\n${part.text}` : part.text;
        continue;
      }
      // Live turns stream `tool-<name>` parts; rehydrated history arrives as
      // `dynamic-tool`. Both settle here once the call has an outcome.
      if (!isToolUIPart(part)) continue;
      if (part.state !== "output-available" && part.state !== "output-error") {
        continue;
      }
      const toolName = getToolName(part);
      const output =
        part.state === "output-available" &&
        part.output &&
        typeof part.output === "object"
          ? (part.output as ToolPayload)
          : null;
      const hasArgs =
        part.input && typeof part.input === "object"
          ? Object.keys(part.input as Record<string, unknown>).length > 0
          : false;
      block.steps.push({
        id: part.toolCallId,
        toolName,
        label: toolLabel(toolName),
        input: hasArgs ? part.input : undefined,
        failed: part.state === "output-error" || output?.type === "error",
      });
      if (output?.type) {
        block.cards.push({ key: part.toolCallId, result: output });
      }
    }
  }

  return blocks;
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
