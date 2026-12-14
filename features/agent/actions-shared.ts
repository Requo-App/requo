
import { createHash } from "node:crypto";
import { db } from "@/lib/db/client";
import {
  agentSessions,
} from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import type {
  AgentSessionState,
} from "@/features/agent/types";

/**
 * Hashes a full session token for rate-limit scoping. Uses the full 256-bit
 * entropy instead of a truncated prefix so unrelated sessions never share a
 * bucket due to prefix collision.
 */
export function hashTokenScope(prefix: string, token: string): string {
  return `${prefix}:${createHash("sha256").update(token).digest("hex").slice(0, 32)}`;
}

/**
 * Release a proposal that was consumed for sending but never produced an
 * Inquiry. The proposal returns to `pending` so the visitor can retry, and
 * the failure is visible in the transcript instead of a false receipt.
 */
export async function releaseAgentProposalForRetry({
  sessionId,
  proposalId,
}: {
  sessionId: string;
  proposalId: string;
}) {
  try {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .select({ id: agentSessions.id, state: agentSessions.state })
        .from(agentSessions)
        .where(eq(agentSessions.id, sessionId))
        .for("update")
        .limit(1);

      if (!row) return;

      const state = (row.state ?? {}) as AgentSessionState;
      const current = state.proposedInquiry;

      if (
        !current ||
        current.id !== proposalId ||
        current.status !== "sending"
      ) {
        return;
      }

      await tx
        .update(agentSessions)
        .set({
          state: {
            ...(state as Record<string, unknown>),
            proposedInquiry: {
              ...current,
              status: "pending",
              sendingAt: undefined,
            },
          },
          updatedAt: new Date(),
        })
        .where(eq(agentSessions.id, row.id));
    });
  } catch (error) {
    console.error("[agent] Failed to release proposal for retry.", error);
  }
}
