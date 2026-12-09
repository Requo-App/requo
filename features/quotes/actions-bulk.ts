"use server";

/** Bulk quote actions: archive, void, delete drafts, restore. */

import { z } from "zod";

import {
  getBusinessQuoteListCacheTags,
  invalidateCacheTags,
} from "@/lib/cache/business-tags";
import {
  getMemberBusinessActionContext,
} from "@/lib/db/business-access";
import {
  bulkArchiveQuotesForBusiness,
  bulkDeleteDraftQuotesForBusiness,
  bulkRestoreQuotesForBusiness,
  bulkVoidQuotesForBusiness,
} from "@/features/quotes/mutations";
import type {
  QuoteBulkActionState,
} from "@/features/quotes/types";

const quoteBulkActionSchema = z.object({
  quoteIds: z
    .array(z.string().min(1))
    .min(1, "Select at least one quote.")
    .max(50, "Cannot bulk-update more than 50 quotes at once."),
});

export async function bulkArchiveQuotesAction(
  _prevState: QuoteBulkActionState,
  formData: FormData,
): Promise<QuoteBulkActionState> {
  const memberAccess = await getMemberBusinessActionContext();
  if (!memberAccess.ok) return { error: memberAccess.error };

  const { user, businessContext } = memberAccess;
  const rawIds = formData.get("quoteIds") as string;
  const parsed = quoteBulkActionSchema.safeParse({
    quoteIds: rawIds ? rawIds.split(",").filter(Boolean) : [],
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    const result = await bulkArchiveQuotesForBusiness({
      businessId: businessContext.business.id,
      quoteIds: parsed.data.quoteIds,
      actorUserId: user.id,
    });

    invalidateCacheTags(getBusinessQuoteListCacheTags(businessContext.business.id));

    return {
      success: `${result.affected} quote${result.affected !== 1 ? "s" : ""} archived.`,
      affected: result.affected,
      skipped: result.skipped,
    };
  } catch (error) {
    console.error("Failed to bulk archive quotes.", error);
    return { error: "We couldn't archive those quotes right now." };
  }
}

export async function bulkVoidQuotesAction(
  _prevState: QuoteBulkActionState,
  formData: FormData,
): Promise<QuoteBulkActionState> {
  const memberAccess = await getMemberBusinessActionContext();
  if (!memberAccess.ok) return { error: memberAccess.error };

  const { user, businessContext } = memberAccess;
  const rawIds = formData.get("quoteIds") as string;
  const parsed = quoteBulkActionSchema.safeParse({
    quoteIds: rawIds ? rawIds.split(",").filter(Boolean) : [],
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    const result = await bulkVoidQuotesForBusiness({
      businessId: businessContext.business.id,
      quoteIds: parsed.data.quoteIds,
      actorUserId: user.id,
    });

    invalidateCacheTags(getBusinessQuoteListCacheTags(businessContext.business.id));

    return {
      success: `${result.affected} quote${result.affected !== 1 ? "s" : ""} voided.`,
      affected: result.affected,
      skipped: result.skipped,
    };
  } catch (error) {
    console.error("Failed to bulk void quotes.", error);
    return { error: "We couldn't void those quotes right now." };
  }
}

export async function bulkDeleteQuotesAction(
  _prevState: QuoteBulkActionState,
  formData: FormData,
): Promise<QuoteBulkActionState> {
  const memberAccess = await getMemberBusinessActionContext();
  if (!memberAccess.ok) return { error: memberAccess.error };

  const { user, businessContext } = memberAccess;
  const rawIds = formData.get("quoteIds") as string;
  const confirmed = formData.get("confirmed") as string;

  if (confirmed !== "true") {
    return { error: "Deletion requires confirmation." };
  }

  const parsed = quoteBulkActionSchema.safeParse({
    quoteIds: rawIds ? rawIds.split(",").filter(Boolean) : [],
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    const result = await bulkDeleteDraftQuotesForBusiness({
      businessId: businessContext.business.id,
      quoteIds: parsed.data.quoteIds,
      actorUserId: user.id,
    });

    invalidateCacheTags(getBusinessQuoteListCacheTags(businessContext.business.id));

    if (result.affected === 0) {
      return {
        error:
          result.skipped > 0
            ? "Only draft, non-archived quotes can be deleted. None of the selected quotes were eligible."
            : "No quotes were deleted.",
        affected: result.affected,
        skipped: result.skipped,
      };
    }

    return {
      success:
        result.skipped > 0
          ? `${result.affected} quote${result.affected !== 1 ? "s" : ""} deleted. ${result.skipped} could not be deleted.`
          : `${result.affected} quote${result.affected !== 1 ? "s" : ""} deleted.`,
      affected: result.affected,
      skipped: result.skipped,
    };
  } catch (error) {
    console.error("Failed to bulk delete quotes.", error);
    return { error: "We couldn't delete those quotes right now." };
  }
}

export async function bulkRestoreQuotesAction(
  _prevState: QuoteBulkActionState,
  formData: FormData,
): Promise<QuoteBulkActionState> {
  const memberAccess = await getMemberBusinessActionContext();
  if (!memberAccess.ok) return { error: memberAccess.error };

  const { user, businessContext } = memberAccess;
  const rawIds = formData.get("quoteIds") as string;
  const parsed = quoteBulkActionSchema.safeParse({
    quoteIds: rawIds ? rawIds.split(",").filter(Boolean) : [],
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    const result = await bulkRestoreQuotesForBusiness({
      businessId: businessContext.business.id,
      quoteIds: parsed.data.quoteIds,
      actorUserId: user.id,
    });

    invalidateCacheTags(getBusinessQuoteListCacheTags(businessContext.business.id));

    if (result.affected === 0) {
      return {
        error: "No quotes were restored. Selected quotes may already be active.",
        affected: 0,
        skipped: result.skipped,
      };
    }

    return {
      success: `${result.affected} quote${result.affected !== 1 ? "s" : ""} restored.`,
      affected: result.affected,
      skipped: result.skipped,
    };
  } catch (error) {
    console.error("Failed to bulk restore quotes.", error);
    return { error: "We couldn't restore those quotes right now." };
  }
}

