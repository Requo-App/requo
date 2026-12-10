"use server";

import { db } from "@/lib/db/client";
import { agentSessions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import type {
  AgentSessionState,
  ProposedInquiry,
} from "@/features/agent/types";

/** Agent proposal approval: completion phase (session stamp + transcript). */

/**
 * Complete the session and record the Inquiry it produced, then persist a
 * tool row plus a short assistant line so a reloaded transcript says what
 * happened. Failures are logged only — the Inquiry already exists.
 */
export async function completeApprovedAgentProposal({
  sessionId,
  proposal,
  inquiryId,
}: {
  sessionId: string;
  proposal: ProposedInquiry;
  inquiryId: string;
}) {
  // Complete the session and record the Inquiry it produced. The card becomes
  // its submitted, read-only state in place.
  try {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .select({
          id: agentSessions.id,
          state: agentSessions.state,
        })
        .from(agentSessions)
        .where(eq(agentSessions.id, sessionId))
        .for("update")
        .limit(1);
      if (!row) return;
      const state = (row.state ?? {}) as AgentSessionState;
      const current = state.proposedInquiry;
      const stamped: ProposedInquiry =
        current && current.id === proposal.id
          ? { ...current, status: "approved", inquiryId }
          : { ...proposal, status: "approved", inquiryId };

      await tx
        .update(agentSessions)
        .set({
          status: "completed",
          inquiryId,
          completedAt: new Date(),
          updatedAt: new Date(),
          state: {
            ...(state as Record<string, unknown>),
            proposedInquiry: stamped,
          },
        })
        .where(eq(agentSessions.id, sessionId));
    });
  } catch (error) {
    console.error("[agent] Failed to complete session after approval.", error);
    // The Inquiry exists — return success so the visitor sees the receipt.
  }

  // Persist a tool row plus a short assistant line so a reloaded transcript
  // says what happened rather than ending abruptly.
  try {
    const { addAgentMessage } = await import(
      "@/features/agent/message-service"
    );
    await addAgentMessage({
      sessionId,
      role: "tool",
      content: JSON.stringify({
        proposalId: proposal.id,
        status: "approved",
        inquiryId,
      }),
      toolName: "propose_inquiry",
      toolCallId: `approve-${proposal.id}`,
    });
    await addAgentMessage({
      sessionId,
      role: "assistant",
      content:
        "Thanks — your inquiry has been sent. The business will review it and get back to you soon.",
    });
  } catch (error) {
    console.error("[agent] Failed to persist approval transcript.", error);
  }
}
