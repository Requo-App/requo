"use server";

import {
  loadSessionByToken,
} from "@/features/agent/session-service";
import { db } from "@/lib/db/client";
import {
  agentSessions,
  businesses,
  services,
} from "@/lib/db/schema";
import { and, eq, isNull } from "drizzle-orm";
import { hasFeatureAccess } from "@/lib/plans/entitlements";
import { getEffectivePlanForBusiness } from "@/lib/billing/subscription-service";
import {
  assertPublicActionRateLimit,
} from "@/lib/public-action-rate-limit";
import { createInquiryParamsSchema } from "@/features/agent/schemas";
import type {
  AgentSessionState,
  ProposedInquiry,
} from "@/features/agent/types";
import { AGENT_PROPOSAL_SENDING_STALE_MS } from "@/features/agent/types";
import { hashTokenScope, releaseAgentProposalForRetry } from "./actions-shared";

/** Agent proposal approval action (proposal to Inquiry). */

type ApproveProposalResult =
  | { success: true; inquiryId: string }
  | { success: false; error: string };

/**
 * Approve a staged Proposed Inquiry (visitor authorised by session token).
 *
 * The only path from proposal to Inquiry: a row-locked read-modify-write that
 * consumes the proposal exactly once, so a double-click or replayed request
 * cannot produce two Inquiries. The Inquiry is created through the existing
 * Agent submission path, so notifications, activity and follow-up behaviour
 * match a form submission.
 *
 * If the plan or Agent toggle lapsed between proposal and approval, the staged
 * proposal is still honoured — Inquiry intake was never gated. Further model
 * work stays refused (the chat boundary), but the lead is not lost. The lapse
 * is logged and both entitlement checks are re-run here.
 *
 * Error messages deliberately avoid the phrases the customer client treats as
 * a dead session ("Invalid or expired session", "not enabled",
 * "not available on this plan") — an approval failure must not throw the
 * visitor out of their own conversation.
 */
export async function approveAgentProposalAction({
  sessionToken,
  values,
  proposalId,
}: {
  sessionToken: string;
  values: unknown;
  proposalId?: string;
}): Promise<ApproveProposalResult> {
  const parsedValues = createInquiryParamsSchema.safeParse(values);
  if (!parsedValues.success) {
    const first = parsedValues.error.issues[0];
    return {
      success: false,
      error: first?.message ?? "Please review the highlighted fields.",
    };
  }

  const allowed = await assertPublicActionRateLimit({
    action: "public-inquiry-submit",
    scope: hashTokenScope("agent-approve", sessionToken),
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

  // Consume the pending proposal exactly once under a row lock.
  type ConsumeOutcome =
    | { kind: "consumed"; proposal: ProposedInquiry; businessId: string }
    | { kind: "already"; inquiryId: string }
    | { kind: "sending" }
    | { kind: "missing" }
    | { kind: "gone" };

  let consume: ConsumeOutcome;
  try {
    consume = await db.transaction(async (tx) => {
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
          customerName: parsedValues.data.customerName,
          customerEmail: parsedValues.data.customerEmail ?? null,
          customerContactMethod: parsedValues.data.customerContactMethod,
          customerContactHandle: parsedValues.data.customerContactHandle,
          serviceSlug: parsedValues.data.serviceSlug,
          details: parsedValues.data.details,
          budgetText: parsedValues.data.budgetText,
          requestedDeadline: parsedValues.data.requestedDeadline,
          additionalFields: parsedValues.data.additionalFields,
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
  } catch (error) {
    console.error("[agent] Failed to consume proposal.", error);
    return {
      success: false,
      error: "Could not send that inquiry. Please try again.",
    };
  }

  if (consume.kind === "gone") {
    return {
      success: false,
      error: "That conversation could not be found. Please start a new one.",
    };
  }
  if (consume.kind === "already") {
    return { success: true, inquiryId: consume.inquiryId };
  }
  if (consume.kind === "sending") {
    return {
      success: false,
      error: "That inquiry is already being sent. Please wait a moment.",
    };
  }
  if (consume.kind === "missing") {
    return {
      success: false,
      error:
        "That proposal is no longer available. Please continue the conversation for a new one.",
    };
  }

  // Re-run both entitlement checks at approval time. A lapse is logged but
  // honoured — intake was never a paid feature.
  const [business] = await db
    .select({
      id: businesses.id,
      name: businesses.name,
      slug: businesses.slug,
      agentEnabled: businesses.agentEnabled,
      publicInquiryEnabled: businesses.publicInquiryEnabled,
    })
    .from(businesses)
    .where(eq(businesses.id, consume.businessId))
    .limit(1);

  if (!business) {
    return {
      success: false,
      error: "Could not send that inquiry. Please try again.",
    };
  }

  // The business-wide public intake switch. Every other public intake path
  // refuses when it is off, so the Agent must refuse too.
  if (!business.publicInquiryEnabled) {
    await releaseAgentProposalForRetry({
      sessionId,
      proposalId: consume.proposal.id,
    });

    return {
      success: false,
      error:
        "This business is not accepting inquiries through chat right now. Please use their inquiry form.",
    };
  }

  const effectivePlan = await getEffectivePlanForBusiness(business.id);

  if (
    !business.agentEnabled ||
    !hasFeatureAccess(effectivePlan, "agent")
  ) {
    console.info("[agent] Honouring staged proposal despite lapsed gate.", {
      businessId: business.id,
      plan: effectivePlan,
      agentEnabled: business.agentEnabled,
      proposalId: consume.proposal.id,
    });
  }

  let inquiryId: string;
  try {
    const { createAgentInquirySubmission } = await import(
      "@/features/inquiries/mutations"
    );
    // Every inquiry must belong to a live Service form. Resolve the
    // visitor-approved slug, falling back to the default form.
    const [selectedForm] = await db
      .select({
        id: services.id,
        name: services.name,
        slug: services.slug,
        businessType: services.businessType,
        isDefault: services.isDefault,
        publicInquiryEnabled: services.publicInquiryEnabled,
      })
      .from(services)
      .where(
        and(
          eq(services.businessId, business.id),
          eq(
            services.slug,
            consume.proposal.values.serviceSlug,
          ),
          eq(services.publicInquiryEnabled, true),
          isNull(services.archivedAt),
        ),
      )
      .limit(1);
    const [defaultForm] = selectedForm
      ? [selectedForm]
      : await db
          .select({
            id: services.id,
            name: services.name,
            slug: services.slug,
            businessType: services.businessType,
            isDefault: services.isDefault,
            publicInquiryEnabled: services.publicInquiryEnabled,
          })
          .from(services)
          .where(
            and(
              eq(services.businessId, business.id),
              eq(services.isDefault, true),
              eq(services.publicInquiryEnabled, true),
              isNull(services.archivedAt),
            ),
          )
          .limit(1);
    if (!defaultForm) {
      await releaseAgentProposalForRetry({
        sessionId,
        proposalId: consume.proposal.id,
      });

      return {
        success: false,
        error: "No active service is available right now.",
      };
    }
    const result = await createAgentInquirySubmission({
      business: {
        id: business.id,
        name: business.name,
        slug: business.slug,
        form: {
          id: defaultForm.id,
          name: defaultForm.name,
          slug: defaultForm.slug,
          businessType: defaultForm.businessType as never,
          isDefault: defaultForm.isDefault,
          publicInquiryEnabled: defaultForm.publicInquiryEnabled,
        },
      },
      submission: {
        customerName: consume.proposal.values.customerName,
        customerEmail: consume.proposal.values.customerEmail ?? null,
        customerContactMethod: consume.proposal.values.customerContactMethod,
        customerContactHandle: consume.proposal.values.customerContactHandle,
        requestedDeadline: consume.proposal.values.requestedDeadline,
        budgetText: consume.proposal.values.budgetText,
        details: consume.proposal.values.details,
        submittedFieldSnapshot: {
          version: 1,
          businessType: "general_project_services",
          fields: [
            {
              id: "agent-collected",
              label: "Collected by",
              value: "Public chat",
              displayValue: "Public chat",
            },
          ],
        },
      },
      sessionId,
    });
    inquiryId = result.inquiryId;
  } catch (error) {
    console.error("[agent] Proposal approval submission failed.", error);
    // The Inquiry was never created. Release the proposal back to `pending`
    // so the visitor can retry: consuming it up front and never releasing it
    // lost the lead permanently and showed a false "sent" receipt.
    await releaseAgentProposalForRetry({
      sessionId,
      proposalId: consume.proposal.id,
    });

    return {
      success: false,
      error: "Could not send that inquiry. Please try again.",
    };
  }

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
        current && current.id === consume.proposal.id
          ? { ...current, status: "approved", inquiryId }
          : { ...consume.proposal, status: "approved", inquiryId };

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
        proposalId: consume.proposal.id,
        status: "approved",
        inquiryId,
      }),
      toolName: "propose_inquiry",
      toolCallId: `approve-${consume.proposal.id}`,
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

  return { success: true, inquiryId };
}
