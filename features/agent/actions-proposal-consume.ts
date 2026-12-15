"use server";

import { db } from "@/lib/db/client";
import { agentSessions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import type { z } from "zod";
import { createInquiryParamsSchema } from "@/features/agent/schemas";
import type {
  AgentSessionState,
  ProposedInquiry,
} from "@/features/agent/types";
import { AGENT_PROPOSAL_SENDING_STALE_MS } from "@/features/agent/types";

/** Agent proposal approval: consume phase (row-locked, exactly once). */

export type ConsumeOutcome =
  | { kind: "consumed"; proposal: ProposedInquiry; businessId: string }
  | { kind: "already"; inquiryId: string }
  | { kind: "sending" }
  | { kind: "missing" }
  | { kind: "gone" };

type ApprovedProposalValues = z.infer<typeof createInquiryParamsSchema>;

/**
 * Consume the pending proposal exactly once under a row lock. Returns the
 * outcome for the approval action to branch on; throws on transaction
 * failure so the caller can surface its existing error.
 */
export async function consumeAgentProposalForApproval({
  sessionToken,
  values,
  proposalId,
}: {
  sessionToken: string;
  values: ApprovedProposalValues;
  proposalId?: string;
}): Promise<ConsumeOutcome> {
  return await db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        id: agentSessions.id,
        businessId: agentSessions.businessId,
        state: agentSessions.state,
        expiresAt: agentSessions.expiresAt,
      })
      .from(agentSessions)
      .where(eq(agentSessions.publicToken, sessionToken))
      .for("update")
      .limit(1);

    if (!row || row.expiresAt < new Date()) {
      return { kind: "gone" } as ConsumeOutcome;
    }

    const state = (row.state ?? {}) as AgentSessionState;
    const pending = state.proposedInquiry;

    if (!pending || pending.status !== "pending") {
      if (
        pending?.status === "approved" &&
        typeof pending.inquiryId === "string"
      ) {
        return {
          kind: "already",
          inquiryId: pending.inquiryId,
        } as ConsumeOutcome;
      }
      if (pending?.status === "approved") {
        return { kind: "sending" } as ConsumeOutcome;
      }
      if (pending?.status === "sending") {
        // A send that never produced an Inquiry (the process died between
        // consuming the proposal and creating the row) is reclaimed once it
        // goes stale, so the visitor can retry instead of losing the lead.
        const sendingAt = pending.sendingAt
          ? Date.parse(pending.sendingAt)
          : Number.NaN;
        const isStale =
          !Number.isFinite(sendingAt) ||
          Date.now() - sendingAt > AGENT_PROPOSAL_SENDING_STALE_MS;

        if (!isStale) {
          return { kind: "sending" } as ConsumeOutcome;
        }

        const reclaimed: ProposedInquiry = {
          ...pending,
          status: "pending",
          sendingAt: undefined,
        };

        await tx
          .update(agentSessions)
          .set({
            state: {
              ...(state as Record<string, unknown>),
              proposedInquiry: reclaimed,
            },
            updatedAt: new Date(),
          })
          .where(eq(agentSessions.id, row.id));

        return {
          kind: "consumed",
          proposal: reclaimed,
          businessId: row.businessId,
        } as ConsumeOutcome;
      }
      return { kind: "missing" } as ConsumeOutcome;
    }

    if (proposalId && pending.id !== proposalId) {
      // Superseded by a revision — the old card is no longer sendable.
      if (
        (state as AgentSessionState).proposedInquiry?.status === "approved"
      ) {
        const current = (state as AgentSessionState).proposedInquiry;
        if (current?.inquiryId) {
          return {
            kind: "already",
            inquiryId: current.inquiryId,
          } as ConsumeOutcome;
        }
      }
      return { kind: "missing" } as ConsumeOutcome;
    }

    const approved: ProposedInquiry = {
      id: pending.id,
      values: {
        customerName: values.customerName,
        customerEmail: values.customerEmail ?? null,
        customerContactMethod: values.customerContactMethod,
        customerContactHandle: values.customerContactHandle,
        serviceSlug: values.serviceSlug,
        details: values.details,
        budgetText: values.budgetText,
        requestedDeadline: values.requestedDeadline,
        additionalFields: values.additionalFields,
      },
      proposedAt: pending.proposedAt,
      status: "sending",
      sendingAt: new Date().toISOString(),
    };

    await tx
      .update(agentSessions)
      .set({
        state: { ...(state as Record<string, unknown>), proposedInquiry: approved },
        updatedAt: new Date(),
      })
      .where(eq(agentSessions.id, row.id));

    return {
      kind: "consumed",
      proposal: approved,
      businessId: row.businessId,
    } as ConsumeOutcome;
  });
}
