/** Knowledge manual-entry actions: create, update, delete. */
"use server";

import { z } from "zod";

import {
  knowledgeEntryInputSchema,
} from "@/features/knowledge/schemas";
import {
  createKnowledgeEntry,
  deleteKnowledgeEntry,
  updateKnowledgeEntry,
} from "@/features/knowledge/mutations";
import { countBusinessKnowledgeSources } from "@/features/knowledge/queries";
import { getBusinessActionContext } from "@/lib/db/business-access";
import { hasFeatureAccess } from "@/lib/plans";
import { getUsageLimit } from "@/lib/plans/usage-limits";
import { sanitizeKnowledgeContent } from "@/lib/ai/input-sanitizer";
import { logAiSecurityEvent } from "@/lib/ai/security-events";
import { firstString } from "@/lib/zod-helpers";
import type { KnowledgeEntryActionState } from "./actions-shared";

// ---------------------------------------------------------------------------
// Manual knowledge entries
// ---------------------------------------------------------------------------

export async function createKnowledgeEntryAction(
  businessSlug: string,
  prevState: KnowledgeEntryActionState,
  formData: FormData,
): Promise<KnowledgeEntryActionState> {
  void prevState;

  const actionContext = await getBusinessActionContext({
    businessSlug,
    minimumRole: "staff",
    requireActiveBusiness: true,
    unauthorizedMessage: "You do not have access to that business action.",
  });

  if (!actionContext.ok) {
    return { error: actionContext.error };
  }

  if (
    !hasFeatureAccess(
      actionContext.businessContext.business.plan,
      "knowledgeBase",
    )
  ) {
    return { error: "Your plan does not include a knowledge base." };
  }

  const parsed = knowledgeEntryInputSchema.safeParse({
    title: firstString(formData.get("title")),
    content: firstString(formData.get("content")),
    category: firstString(formData.get("category")) ?? undefined,
  });

  if (!parsed.success) {
    return {
      error: "Check the highlighted fields and try again.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors as KnowledgeEntryActionState["fieldErrors"],
    };
  }

  // Sanitize knowledge content against prompt-injection before persistence.
  const sanitization = sanitizeKnowledgeContent(
    parsed.data.title,
    parsed.data.content,
  );

  if (sanitization.status === "rejected") {
    await logAiSecurityEvent({
      eventType: "injection_rejected",
      patternMatched: sanitization.patterns.join(", "),
      userId: actionContext.user.id,
      businessId: actionContext.businessContext.business.id,
      rawInput: `${parsed.data.title}\n${parsed.data.content}`.slice(0, 200),
    });

    return {
      error: "That content could not be saved. Remove instruction-style text and try again.",
    };
  }

  const businessId = actionContext.businessContext.business.id;
  const plan = actionContext.businessContext.business.plan;
  const limit = getUsageLimit(plan, "knowledgeSourcesPerBusiness");

  if (limit !== null) {
    const current = await countBusinessKnowledgeSources(businessId);
    if (current >= limit) {
      return {
        error: `This plan supports ${limit} knowledge sources. Remove a source or upgrade to add another.`,
      };
    }
  }

  try {
    await createKnowledgeEntry({
      businessId,
      entry: {
        // The sanitizer returns the title and the content separately. Assigning
        // the content to both fields replaced the owner's title with the body
        // text and made every entry longer than the title constraint
        // unsaveable.
        title: sanitization.title || parsed.data.title,
        content: sanitization.content || parsed.data.content,
        category: parsed.data.category,
      },
    });

    return { success: "Knowledge entry saved." };
  } catch (error) {
    console.error("Failed to create knowledge entry.", error);
    return { error: "We couldn't save that entry right now." };
  }
}

export async function updateKnowledgeEntryAction(
  businessSlug: string,
  knowledgeEntryId: string,
  prevState: KnowledgeEntryActionState,
  formData: FormData,
): Promise<KnowledgeEntryActionState> {
  void prevState;

  const actionContext = await getBusinessActionContext({
    businessSlug,
    minimumRole: "staff",
    requireActiveBusiness: true,
    unauthorizedMessage: "You do not have access to that business action.",
  });

  if (!actionContext.ok) {
    return { error: actionContext.error };
  }

  if (
    !hasFeatureAccess(
      actionContext.businessContext.business.plan,
      "knowledgeBase",
    )
  ) {
    return { error: "Your plan does not include a knowledge base." };
  }

  const parsed = knowledgeEntryInputSchema.safeParse({
    title: firstString(formData.get("title")),
    content: firstString(formData.get("content")),
    category: firstString(formData.get("category")) ?? undefined,
  });

  if (!parsed.success) {
    return {
      error: "Check the highlighted fields and try again.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors as KnowledgeEntryActionState["fieldErrors"],
    };
  }

  const sanitization = sanitizeKnowledgeContent(
    parsed.data.title,
    parsed.data.content,
  );

  if (sanitization.status === "rejected") {
    await logAiSecurityEvent({
      eventType: "injection_rejected",
      patternMatched: sanitization.patterns.join(", "),
      userId: actionContext.user.id,
      businessId: actionContext.businessContext.business.id,
      rawInput: `${parsed.data.title}\n${parsed.data.content}`.slice(0, 200),
    });

    return {
      error: "That content could not be saved. Remove instruction-style text and try again.",
    };
  }

  try {
    const result = await updateKnowledgeEntry({
      businessId: actionContext.businessContext.business.id,
      knowledgeEntryId,
      update: {
        title: sanitization.title || parsed.data.title,
        content: sanitization.content || parsed.data.content,
        category: parsed.data.category,
      },
    });

    if (!result) {
      return { error: "That knowledge entry could not be found." };
    }

    return { success: "Knowledge entry updated." };
  } catch (error) {
    console.error("Failed to update knowledge entry.", error);
    return { error: "We couldn't save that entry right now." };
  }
}

export async function deleteKnowledgeEntryAction(
  businessSlug: string,
  knowledgeEntryId: string,
): Promise<KnowledgeEntryActionState> {
  const actionContext = await getBusinessActionContext({
    businessSlug,
    minimumRole: "staff",
    requireActiveBusiness: true,
    unauthorizedMessage: "You do not have access to that business action.",
  });

  if (!actionContext.ok) {
    return { error: actionContext.error };
  }

  try {
    const result = await deleteKnowledgeEntry({
      businessId: actionContext.businessContext.business.id,
      knowledgeEntryId,
    });

    if (!result) {
      return { error: "That knowledge entry could not be found." };
    }

    return { success: "Knowledge entry deleted." };
  } catch (error) {
    console.error("Failed to delete knowledge entry.", error);
    return { error: "We couldn't delete that entry right now." };
  }
}

// ---------------------------------------------------------------------------
// Knowledge files
// ---------------------------------------------------------------------------

