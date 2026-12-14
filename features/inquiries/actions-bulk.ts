"use server";

/** Bulk inquiry actions: selection ids, archive, delete, status change, unarchive. */

import { z } from "zod";

import {
  getBusinessInquiryDetailCacheTags,
  getBusinessInquiryListCacheTags,
  updateCacheTags,
} from "@/lib/cache/business-tags";
import {
  getMemberBusinessActionContext,
} from "@/lib/db/business-access";
import {
  bulkArchiveInquiriesForBusiness,
  bulkChangeInquiryStatusForBusiness,
  bulkDeleteInquiriesForBusiness,
  bulkUnarchiveInquiriesForBusiness,
} from "@/features/inquiries/mutations";
import {
  getInquiryIdsMatchingFiltersForBusiness,
} from "@/features/inquiries/queries";
import {
  inquiryListFiltersSchema,
} from "@/features/inquiries/schemas";
import type {
  InquiryBulkActionState,
} from "@/features/inquiries/types";
import {
  inquiryBulkSelectionLimit,
} from "@/features/inquiries/utils";

import {
  getTextValue,
} from "./actions-shared";
// --- Bulk Action Schemas ---

const inquiryBulkActionSchema = z.object({
  inquiryIds: z
    .array(z.string().min(1))
    .min(1, "Select at least one inquiry.")
    .max(
      inquiryBulkSelectionLimit,
      `Cannot bulk-update more than ${inquiryBulkSelectionLimit} inquiries at once.`,
    ),
});

/**
 * Resolves the ids of every inquiry matching the given URL filters, capped
 * at the bulk-selection limit.
 *
 * The list route only warms a window of pages around the current one, so
 * the client cannot derive the full matching set on its own. Without this
 * the "Select all" affordance would silently select fewer rows than the
 * user was told, and a bulk archive/delete would affect a different set
 * than the one on screen.
 */
export async function getInquiryIdsForBulkSelectionAction(
  searchParams: Record<string, string | string[] | undefined>,
): Promise<string[]> {
  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    throw new Error(memberAccess.error);
  }

  const parsedFilters = inquiryListFiltersSchema.safeParse(searchParams);

  if (!parsedFilters.success) {
    throw new Error("We couldn't read the current inquiry filters.");
  }

  const { page: _page, ...filters } = parsedFilters.data;

  return getInquiryIdsMatchingFiltersForBusiness({
    businessId: memberAccess.businessContext.business.id,
    // The list page always renders with the unread filter off.
    filters: { ...filters, unread: false },
    limit: inquiryBulkSelectionLimit,
  });
}

const inquiryBulkStatusTargets = [
  "new",
  "quoted",
  "waiting",
  "won",
  "lost",
] as const;

const inquiryBulkStatusChangeSchema = inquiryBulkActionSchema.extend({
  targetStatus: z.enum(inquiryBulkStatusTargets),
});

// --- Bulk Action Server Actions ---

export async function bulkArchiveInquiriesAction(
  _prevState: InquiryBulkActionState,
  formData: FormData,
): Promise<InquiryBulkActionState> {
  const memberAccess = await getMemberBusinessActionContext();
  if (!memberAccess.ok) return { error: memberAccess.error };

  const { user, businessContext } = memberAccess;
  const rawIds = getTextValue(formData, "inquiryIds");
  const parsed = inquiryBulkActionSchema.safeParse({
    inquiryIds: rawIds ? rawIds.split(",").filter(Boolean) : [],
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    const result = await bulkArchiveInquiriesForBusiness({
      businessId: businessContext.business.id,
      inquiryIds: parsed.data.inquiryIds,
      actorUserId: user.id,
    });

    updateCacheTags(getBusinessInquiryListCacheTags(businessContext.business.id));

    if (result.affected === 0) {
      return {
        error: "No inquiries were archived. Selected inquiries may have already been archived.",
        affected: 0,
        skipped: result.skipped,
      };
    }

    return {
      success: `${result.affected} ${result.affected === 1 ? "inquiry" : "inquiries"} archived.`,
      affected: result.affected,
      skipped: result.skipped,
    };
  } catch (error) {
    console.error("Failed to bulk archive inquiries.", error);
    return { error: "We couldn't archive those inquiries right now." };
  }
}

export async function bulkDeleteInquiriesAction(
  _prevState: InquiryBulkActionState,
  formData: FormData,
): Promise<InquiryBulkActionState> {
  const memberAccess = await getMemberBusinessActionContext();
  if (!memberAccess.ok) return { error: memberAccess.error };

  const { user, businessContext } = memberAccess;
  const rawIds = getTextValue(formData, "inquiryIds");
  const parsed = inquiryBulkActionSchema.safeParse({
    inquiryIds: rawIds ? rawIds.split(",").filter(Boolean) : [],
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    const result = await bulkDeleteInquiriesForBusiness({
      businessId: businessContext.business.id,
      inquiryIds: parsed.data.inquiryIds,
      actorUserId: user.id,
    });

    const cacheTags = [
      ...getBusinessInquiryListCacheTags(businessContext.business.id),
      ...parsed.data.inquiryIds.flatMap((id) =>
        getBusinessInquiryDetailCacheTags(businessContext.business.id, id),
      ),
    ];
    updateCacheTags(cacheTags);

    if (result.affected === 0) {
      return {
        error: "No inquiries were deleted. Selected inquiries may have already been deleted.",
        affected: 0,
        skipped: result.skipped,
      };
    }

    return {
      success: `${result.affected} ${result.affected === 1 ? "inquiry" : "inquiries"} deleted.`,
      affected: result.affected,
      skipped: result.skipped,
    };
  } catch (error) {
    console.error("Failed to bulk delete inquiries.", error);
    return { error: "We couldn't delete those inquiries right now." };
  }
}

export async function bulkChangeInquiryStatusAction(
  _prevState: InquiryBulkActionState,
  formData: FormData,
): Promise<InquiryBulkActionState> {
  const memberAccess = await getMemberBusinessActionContext();
  if (!memberAccess.ok) return { error: memberAccess.error };

  const { user, businessContext } = memberAccess;
  const rawIds = getTextValue(formData, "inquiryIds");
  const rawStatus = getTextValue(formData, "targetStatus");
  const parsed = inquiryBulkStatusChangeSchema.safeParse({
    inquiryIds: rawIds ? rawIds.split(",").filter(Boolean) : [],
    targetStatus: rawStatus,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    const result = await bulkChangeInquiryStatusForBusiness({
      businessId: businessContext.business.id,
      inquiryIds: parsed.data.inquiryIds,
      actorUserId: user.id,
      targetStatus: parsed.data.targetStatus,
    });

    updateCacheTags(getBusinessInquiryListCacheTags(businessContext.business.id));

    return {
      success: `${result.affected} inquiry${result.affected !== 1 ? "ies" : ""} updated.`,
      affected: result.affected,
      skipped: result.skipped,
    };
  } catch (error) {
    console.error("Failed to bulk change inquiry status.", error);
    return { error: "We couldn't update those inquiries right now." };
  }
}

export async function bulkUnarchiveInquiriesAction(
  _prevState: InquiryBulkActionState,
  formData: FormData,
): Promise<InquiryBulkActionState> {
  const memberAccess = await getMemberBusinessActionContext();
  if (!memberAccess.ok) return { error: memberAccess.error };

  const { user, businessContext } = memberAccess;
  const rawIds = getTextValue(formData, "inquiryIds");
  const parsed = inquiryBulkActionSchema.safeParse({
    inquiryIds: rawIds ? rawIds.split(",").filter(Boolean) : [],
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    const result = await bulkUnarchiveInquiriesForBusiness({
      businessId: businessContext.business.id,
      inquiryIds: parsed.data.inquiryIds,
      actorUserId: user.id,
    });

    updateCacheTags(getBusinessInquiryListCacheTags(businessContext.business.id));

    if (result.affected === 0) {
      return {
        error: "No inquiries were restored. Selected inquiries may already be active.",
        affected: 0,
        skipped: result.skipped,
      };
    }

    return {
      success: `${result.affected} ${result.affected === 1 ? "inquiry" : "inquiries"} restored.`,
      affected: result.affected,
      skipped: result.skipped,
    };
  } catch (error) {
    console.error("Failed to bulk restore inquiries.", error);
    return { error: "We couldn't restore those inquiries right now." };
  }
}

/**
 * Shared per-business read receipt for opening the inquiry detail.
 *
 * Must run as a Server Action (invoked from a client tracker after paint) —
 * cache invalidation cannot happen during render or inside `"use cache"`
 * functions.
 *
 * Uses stale-while-revalidate (`revalidateTag(..., "max")`, invoices
 * `invalidate()` pattern) — never `updateTag`. Back navigation keeps serving
 * the instant router-cache payload with no skeleton (stale content is served
 * while the fresh read happens in the background). Instant read UI comes
 * from the client tracker (local viewed store patch applied by the list +
 * badge decrement gated on `marked`). The DB write persists the truth and
 * the revalidation converges the hot list/badge cache in the background, so
 * reloads and other sessions catch up without any manual refresh.
 */
