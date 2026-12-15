"use server";

/** Single-record lifecycle actions: archive, unarchive, delete, mark viewed. */

import { revalidateTag } from "next/cache";

import { runRecordAction } from "@/lib/actions/run-record-action";
import {
  getBusinessInquiryListCacheTags,
  updateCacheTags,
} from "@/lib/cache/business-tags";
import {
  getMemberBusinessActionContext,
} from "@/lib/db/business-access";
import {
  archiveInquiryForBusiness,
  deleteInquiryForBusiness,
  markInquiryViewedForBusiness,
  unarchiveInquiryForBusiness,
} from "@/features/inquiries/mutations";
import type {
  InquiryRecordActionState,
} from "@/features/inquiries/types";

import {
  getInquiryMutationCacheTags,
  getTextValue,
} from "./actions-shared";
async function runInquiryRecordAction(
  inquiryId: string,
  mutation: (input: {
    businessId: string;
    inquiryId: string;
    actorUserId: string;
  }) => Promise<
    | {
        changed: boolean;
        deleted?: boolean;
        locked?: boolean;
        lockedReason?: "archived";
      }
    | null
  >,
  messages: {
    success: string;
    unchanged: string;
    missing?: string;
    archivedLocked?: string;
    fallbackError: string;
    redirectHref?: string;
  },
): Promise<InquiryRecordActionState> {
  return runRecordAction<InquiryRecordActionState, {
    changed: boolean;
    deleted?: boolean;
    locked?: boolean;
    lockedReason?: "archived";
  }>({
    runMutation: ({ businessId, actorUserId }) =>
      mutation({ businessId, inquiryId, actorUserId }),
    missingError: messages.missing ?? "That inquiry could not be found.",
    lockedError: (result) =>
      result.locked
        ? (messages.archivedLocked ?? "Unarchive this inquiry first.")
        : null,
    isSuccessful: (result) => (result.changed || result.deleted) ?? false,
    invalidate: (result, businessId) =>
      updateCacheTags(getInquiryMutationCacheTags(businessId, inquiryId)),
    messages: {
      success: messages.success,
      unchanged: messages.unchanged,
      fallbackError: messages.fallbackError,
      genericError: "We couldn't update that inquiry right now.",
      redirectHref: messages.redirectHref,
    },
  });
}

export async function archiveInquiryAction(
  inquiryId: string,
  _prevState: InquiryRecordActionState,
  _formData: FormData,
): Promise<InquiryRecordActionState> {
  void _prevState;
  void _formData;

  return runInquiryRecordAction(inquiryId, archiveInquiryForBusiness, {
    success: "Inquiry archived.",
    unchanged: "Inquiry is already archived.",
    fallbackError: "Failed to archive inquiry.",
  });
}

export async function unarchiveInquiryAction(
  inquiryId: string,
  _prevState: InquiryRecordActionState,
  _formData: FormData,
): Promise<InquiryRecordActionState> {
  void _prevState;
  void _formData;

  return runInquiryRecordAction(inquiryId, unarchiveInquiryForBusiness, {
    success: "Inquiry restored to active.",
    unchanged: "Inquiry is already active.",
    fallbackError: "Failed to unarchive inquiry.",
  });
}

export async function deleteInquiryAction(
  inquiryId: string,
  _prevState?: InquiryRecordActionState,
  formData?: FormData,
): Promise<InquiryRecordActionState> {
  // The redirect target arrives from a hidden input. `runRecordAction`
  // narrows it to a same-origin relative path before redirecting.
  const redirectHref = formData ? getTextValue(formData, "redirectHref") : null;

  return runInquiryRecordAction(inquiryId, deleteInquiryForBusiness, {
    success: "Inquiry deleted.",
    unchanged: "Inquiry is already deleted.",
    fallbackError: "Failed to delete inquiry.",
    redirectHref: redirectHref || undefined,
  });
}

// --- Bulk Action Schemas ---

export async function markInquiryViewedAction(
  inquiryId: string,
): Promise<{ marked: boolean }> {
  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return { marked: false };
  }

  const { user, businessContext } = memberAccess;

  try {
    const { marked } = await markInquiryViewedForBusiness({
      businessId: businessContext.business.id,
      inquiryId,
      actorUserId: user.id,
    });

    // Only the first view changes anything — skip revalidation on revisits
    // so repeat opens stay fully cache-hot. List + unread badge share these
    // tags, so one pass converges both.
    if (marked) {
      for (const tag of getBusinessInquiryListCacheTags(
        businessContext.business.id,
      )) {
        revalidateTag(tag, "max");
      }
    }

    return { marked };
  } catch (error) {
    console.error("Failed to mark inquiry viewed.", error);

    return { marked: false };
  }
}

