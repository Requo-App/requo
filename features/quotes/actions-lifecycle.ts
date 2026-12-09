"use server";

/** Quote record lifecycle actions: delete draft, archive, restore, void. */

import { runRecordAction } from "@/lib/actions/run-record-action";
import {
  invalidateCacheTags,
} from "@/lib/cache/business-tags";
import {
  archiveQuoteForBusiness,
  deleteDraftQuoteForBusiness,
  restoreArchivedQuoteForBusiness,
  voidQuoteForBusiness,
} from "@/features/quotes/mutations";
import type {
  QuoteRecordActionState,
} from "@/features/quotes/types";

import { getQuoteMutationCacheTags } from "./actions-shared";
async function runQuoteRecordAction(
  quoteId: string,
  mutation: (input: {
    businessId: string;
    quoteId: string;
    actorUserId: string;
  }) => Promise<
    | {
        inquiryId: string | null;
        changed?: boolean;
        deleted?: boolean;
        locked?: boolean;
        lockedReason?: "archived" | "draft" | "lifecycle";
        quoteNumber: string;
        status: string;
      }
    | null
  >,
  messages: {
    success: string;
    unchanged: string;
    lockedDraft?: string;
    lockedArchived?: string;
    lockedLifecycle?: string;
    fallbackError: string;
    redirectHref?: string;
  },
): Promise<QuoteRecordActionState> {
  return runRecordAction<QuoteRecordActionState, {
    inquiryId: string | null;
    changed?: boolean;
    deleted?: boolean;
    locked?: boolean;
    lockedReason?: "archived" | "draft" | "lifecycle";
    quoteNumber: string;
    status: string;
  }>({
    runMutation: ({ businessId, actorUserId }) =>
      mutation({ businessId, quoteId, actorUserId }),
    missingError: "That quote could not be found.",
    lockedError: (result) =>
      result.locked
        ? result.lockedReason === "draft"
          ? (messages.lockedDraft ?? "Draft quotes use a different action.")
          : result.lockedReason === "archived"
            ? (messages.lockedArchived ?? "Restore this quote to active first.")
            : (messages.lockedLifecycle ?? "This quote can no longer be changed that way.")
        : null,
    isSuccessful: (result) => (result.changed || result.deleted) ?? false,
    invalidate: (result, businessId) =>
      invalidateCacheTags(
        getQuoteMutationCacheTags(businessId, quoteId, result.inquiryId),
      ),
    messages: {
      success: messages.success,
      unchanged: messages.unchanged,
      fallbackError: messages.fallbackError,
      genericError: "We couldn't update that quote right now.",
      redirectHref: messages.redirectHref,
    },
  });
}

export async function deleteDraftQuoteAction(
  quoteId: string,
  _prevState?: QuoteRecordActionState,
  formData?: FormData,
): Promise<QuoteRecordActionState> {
  const redirectHref = formData ? formData.get("redirectHref") as string | null : null;

  return runQuoteRecordAction(quoteId, deleteDraftQuoteForBusiness, {
    success: "Draft quote deleted.",
    unchanged: "Draft quote is already deleted.",
    lockedArchived: "Restore this draft to active before deleting it.",
    lockedLifecycle:
      "Only draft quotes can be deleted. Use void or archive for quotes that were already sent.",
    fallbackError: "Failed to delete draft quote.",
    redirectHref: redirectHref || undefined,
  });
}

export async function archiveQuoteAction(
  quoteId: string,
  _prevState: QuoteRecordActionState,
  _formData: FormData,
): Promise<QuoteRecordActionState> {
  void _prevState;
  void _formData;

  return runQuoteRecordAction(quoteId, archiveQuoteForBusiness, {
    success: "Quote archived.",
    unchanged: "Quote is already archived.",
    lockedDraft: "Delete draft quotes instead of archiving them.",
    fallbackError: "Failed to archive quote.",
  });
}

export async function restoreArchivedQuoteAction(
  quoteId: string,
  _prevState: QuoteRecordActionState,
  _formData: FormData,
): Promise<QuoteRecordActionState> {
  void _prevState;
  void _formData;

  return runQuoteRecordAction(quoteId, restoreArchivedQuoteForBusiness, {
    success: "Quote restored to active.",
    unchanged: "Quote is already active.",
    fallbackError: "Failed to restore archived quote.",
  });
}

export async function voidQuoteAction(
  quoteId: string,
  _prevState: QuoteRecordActionState,
  _formData: FormData,
): Promise<QuoteRecordActionState> {
  void _prevState;
  void _formData;

  return runQuoteRecordAction(quoteId, voidQuoteForBusiness, {
    success: "Quote voided.",
    unchanged: "Quote is already voided.",
    lockedLifecycle: "Only sent quotes can be voided.",
    fallbackError: "Failed to void quote.",
  });
}

