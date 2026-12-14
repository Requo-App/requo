"use server";

import {
  getBusinessInquiryDetailCacheTags,
  getBusinessQuoteDetailCacheTags,
  uniqueCacheTags,
  updateCacheTags,
} from "@/lib/cache/business-tags";
import { getMemberBusinessActionContext } from "@/lib/db/business-access";
import {
  bulkCompleteFollowUpsForBusiness,
  bulkSkipFollowUpsForBusiness,
} from "@/features/follow-ups/mutations";
import {
  followUpBulkActionSchema,
} from "@/features/follow-ups/schemas";
import type {
  FollowUpBulkActionState,
} from "@/features/follow-ups/types";
import {
  getFollowUpMutationCacheTags,
} from "./actions-shared";

/** Bulk follow-up actions: bulk complete and bulk skip. */

export async function bulkCompleteFollowUpsAction(
  _prevState: FollowUpBulkActionState,
  formData: FormData,
): Promise<FollowUpBulkActionState> {
  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return { error: memberAccess.error };
  }

  const { user, businessContext } = memberAccess;
  const rawIds = formData.get("followUpIds") as string;
  const completionNote = (formData.get("completionNote") as string) || undefined;

  const parsed = followUpBulkActionSchema.safeParse({
    followUpIds: rawIds ? rawIds.split(",").filter(Boolean) : [],
    completionNote,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    const result = await bulkCompleteFollowUpsForBusiness({
      businessId: businessContext.business.id,
      followUpIds: parsed.data.followUpIds,
      actorUserId: user.id,
      completionNote: parsed.data.completionNote,
      timezone: businessContext.business.timezone,
    });

    const tags = getFollowUpMutationCacheTags({
      businessId: businessContext.business.id,
    });
    // Also invalidate specific inquiry/quote caches
    for (const inquiryId of result.inquiryIds) {
      tags.push(...getBusinessInquiryDetailCacheTags(businessContext.business.id, inquiryId));
    }
    for (const quoteId of result.quoteIds) {
      tags.push(...getBusinessQuoteDetailCacheTags(businessContext.business.id, quoteId));
    }
    updateCacheTags(uniqueCacheTags(tags));

    return {
      success: result.affected > 0
        ? `${result.affected} follow-up${result.affected > 1 ? "s" : ""} marked done.`
        : "No pending follow-ups to complete.",
      affected: result.affected,
    };
  } catch (error) {
    console.error("Failed to bulk complete follow-ups.", error);
    return { error: "We couldn't complete those follow-ups right now." };
  }
}

// ---------------------------------------------------------------------------
// Bulk Skip
// ---------------------------------------------------------------------------

export async function bulkSkipFollowUpsAction(
  _prevState: FollowUpBulkActionState,
  formData: FormData,
): Promise<FollowUpBulkActionState> {
  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return { error: memberAccess.error };
  }

  const { user, businessContext } = memberAccess;
  const rawIds = formData.get("followUpIds") as string;

  const parsed = followUpBulkActionSchema.safeParse({
    followUpIds: rawIds ? rawIds.split(",").filter(Boolean) : [],
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    const result = await bulkSkipFollowUpsForBusiness({
      businessId: businessContext.business.id,
      followUpIds: parsed.data.followUpIds,
      actorUserId: user.id,
    });

    const tags = getFollowUpMutationCacheTags({
      businessId: businessContext.business.id,
    });
    for (const inquiryId of result.inquiryIds) {
      tags.push(...getBusinessInquiryDetailCacheTags(businessContext.business.id, inquiryId));
    }
    for (const quoteId of result.quoteIds) {
      tags.push(...getBusinessQuoteDetailCacheTags(businessContext.business.id, quoteId));
    }
    updateCacheTags(uniqueCacheTags(tags));

    return {
      success: result.affected > 0
        ? `${result.affected} follow-up${result.affected > 1 ? "s" : ""} skipped.`
        : "No pending follow-ups to skip.",
      affected: result.affected,
    };
  } catch (error) {
    console.error("Failed to bulk skip follow-ups.", error);
    return { error: "We couldn't skip those follow-ups right now." };
  }
}

