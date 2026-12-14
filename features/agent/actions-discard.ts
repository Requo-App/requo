"use server";

import {
  loadSessionByToken,
} from "@/features/agent/session-service";
import { db } from "@/lib/db/client";
import {
  agentSessions,
} from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import {
  assertPublicActionRateLimit,
} from "@/lib/public-action-rate-limit";
import type {
  AgentSessionState,
} from "@/features/agent/types";
import { hashTokenScope } from "./actions-shared";

/** Agent proposal discard action. */

type DiscardProposalResult =
  | { success: true }
  | { success: false; error: string };

/**
 * Discard a staged Proposed Inquiry. Quiet, immediate, no confirmation:
 * declining costs nothing. Clears the proposal, tells the model it was
 * declined (via the persisted transcript) so the conversation can respond
 * sensibly, and leaves the chat open.
 */
export async function discardAgentProposalAction({
  sessionToken,
  proposalId,
}: {
  sessionToken: string;
  proposalId?: string;
}): Promise<DiscardProposalResult> {
  const allowed = await assertPublicActionRateLimit({
    action: "public-inquiry-submit",
    scope: hashTokenScope("agent-discard", sessionToken),
    limit: 20,
    windowMs: 60 * 60 * 1000,
  });
  if (!allowed) {
    return {
      success: false,
      error: "Too many attempts. Please wait a moment before trying again.",
    };
  }

  const sessionData = await loadSessionByToken(sessionToken);
  if (!sessionData) {
    return {
      success: false,
      error: "That conversation could not be found. Please start a new one.",
    };
  }

  const sessionId = sessionData.id;

  try {
    const outcome = await db.transaction(async (tx) => {
      const [row] = await tx
        .select({
          id: agentSessions.id,
          state: agentSessions.state,
          expiresAt: agentSessions.expiresAt,
        })
        .from(agentSessions)
        .where(eq(agentSessions.publicToken, sessionToken))
        .for("update")
        .limit(1);

      if (!row || row.expiresAt < new Date()) return { kind: "gone" as const };

      const state = (row.state ?? {}) as AgentSessionState;
      const pending = state.proposedInquiry;
      if (!pending || pending.status !== "pending") return { kind: "missing" as const };
      if (proposalId && pending.id !== proposalId) {
        return { kind: "missing" as const };
      }

      const { proposedInquiry: _removed, ...rest } = state as AgentSessionState & Record<string, unknown>;
      await tx
        .update(agentSessions)
        .set({ state: rest, updatedAt: new Date() })
        .where(eq(agentSessions.id, row.id));

      return { kind: "cleared" as const, proposalId: pending.id };
    });

    if (outcome.kind === "gone") {
      return {
        success: false,
        error: "That conversation could not be found. Please start a new one.",
      };
    }
    if (outcome.kind === "missing") {
      return {
        success: false,
        error: "There is no proposal to discard.",
      };
    }

    try {
      const { addAgentMessage } = await import(
        "@/features/agent/message-service"
      );
      await addAgentMessage({
        sessionId,
        role: "tool",
        content: JSON.stringify({
          proposalId: outcome.proposalId,
          status: "discarded",
        }),
        toolName: "propose_inquiry",
        toolCallId: `discard-${outcome.proposalId}`,
      });
      await addAgentMessage({
        sessionId,
        role: "assistant",
        content:
          "No problem — I've discarded that. Let me know how you'd like to proceed.",
      });
    } catch (error) {
      console.error("[agent] Failed to persist discard transcript.", error);
    }

    return { success: true };
  } catch (error) {
    console.error("[agent] Failed to discard proposal.", error);
    return {
      success: false,
      error: "Could not discard that proposal. Please try again.",
    };
  }
}

