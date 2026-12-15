"use server";

import { db } from "@/lib/db/client";
import { businesses, services } from "@/lib/db/schema";
import { and, eq, isNull } from "drizzle-orm";
import { hasFeatureAccess } from "@/lib/plans/entitlements";
import { getEffectivePlanForBusiness } from "@/lib/billing/subscription-service";
import type { ProposedInquiry } from "@/features/agent/types";
import { releaseAgentProposalForRetry } from "./actions-shared";
import type { ApproveProposalResult } from "./actions-proposal-approve";

/** Agent proposal approval: submit phase (entitlement + Inquiry creation). */

/**
 * Create the Inquiry for a consumed proposal. On any failure the proposal is
 * released back to `pending` so the visitor can retry. A lapsed plan or Agent
 * toggle is logged but honoured — intake was never a paid feature.
 */
export async function submitApprovedAgentProposal({
  sessionId,
  proposal,
  businessId,
}: {
  sessionId: string;
  proposal: ProposedInquiry;
  businessId: string;
}): Promise<ApproveProposalResult> {
  const [business] = await db
    .select({
      id: businesses.id,
      name: businesses.name,
      slug: businesses.slug,
      agentEnabled: businesses.agentEnabled,
      publicInquiryEnabled: businesses.publicInquiryEnabled,
    })
    .from(businesses)
    .where(eq(businesses.id, businessId))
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
      proposalId: proposal.id,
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
      proposalId: proposal.id,
    });
  }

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
            proposal.values.serviceSlug,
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
        proposalId: proposal.id,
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
        customerName: proposal.values.customerName,
        customerEmail: proposal.values.customerEmail ?? null,
        customerContactMethod: proposal.values.customerContactMethod,
        customerContactHandle: proposal.values.customerContactHandle,
        requestedDeadline: proposal.values.requestedDeadline,
        budgetText: proposal.values.budgetText,
        details: proposal.values.details,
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
    return { success: true, inquiryId: result.inquiryId };
  } catch (error) {
    console.error("[agent] Proposal approval submission failed.", error);
    // The Inquiry was never created. Release the proposal back to `pending`
    // so the visitor can retry: consuming it up front and never releasing it
    // lost the lead permanently and showed a false "sent" receipt.
    await releaseAgentProposalForRetry({
      sessionId,
      proposalId: proposal.id,
    });

    return {
      success: false,
      error: "Could not send that inquiry. Please try again.",
    };
  }
}
