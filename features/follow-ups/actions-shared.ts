
import { runRecordAction } from "@/lib/actions/run-record-action";
import {
  getBusinessFollowUpListCacheTags,
  getBusinessInquiryDetailCacheTags,
  getBusinessInquiryListCacheTags,
  getBusinessQuoteDetailCacheTags,
  getBusinessQuoteListCacheTags,
  uniqueCacheTags,
  updateCacheTags,
} from "@/lib/cache/business-tags";
import type {
  FollowUpCreateFieldErrors,
  FollowUpEditFieldErrors,
  FollowUpReassignFieldErrors,
  FollowUpRecordActionState,
  FollowUpRescheduleFieldErrors,
} from "@/features/follow-ups/types";

export function getFollowUpMutationCacheTags({
  businessId,
  inquiryId,
  quoteId,
}: {
  businessId: string;
  inquiryId?: string | null;
  quoteId?: string | null;
}) {
  return uniqueCacheTags([
    ...getBusinessFollowUpListCacheTags(businessId),
    ...getBusinessInquiryListCacheTags(businessId),
    ...getBusinessQuoteListCacheTags(businessId),
    ...(inquiryId ? getBusinessInquiryDetailCacheTags(businessId, inquiryId) : []),
    ...(quoteId ? getBusinessQuoteDetailCacheTags(businessId, quoteId) : []),
  ]);
}

export function getCreateFieldErrors(
  fieldErrors: Record<string, string[] | undefined>,
): FollowUpCreateFieldErrors {
  return {
    title: fieldErrors.title,
    reason: fieldErrors.reason,
    channel: fieldErrors.channel,
    category: fieldErrors.category,
    sendMode: fieldErrors.sendMode,
    dueDate: fieldErrors.dueDate,
    recurrence: fieldErrors.recurrence,
    recurrenceLimit: fieldErrors.recurrenceLimit,
    terminationCondition: fieldErrors.terminationCondition,
  };
}

export function getEditFieldErrors(
  fieldErrors: Record<string, string[] | undefined>,
): FollowUpEditFieldErrors {
  return {
    title: fieldErrors.title,
    reason: fieldErrors.reason,
    channel: fieldErrors.channel,
    category: fieldErrors.category,
    sendMode: fieldErrors.sendMode,
    dueDate: fieldErrors.dueDate,
    recurrence: fieldErrors.recurrence,
    recurrenceLimit: fieldErrors.recurrenceLimit,
    terminationCondition: fieldErrors.terminationCondition,
  };
}

export function getRescheduleFieldErrors(
  fieldErrors: Record<string, string[] | undefined>,
): FollowUpRescheduleFieldErrors {
  return {
    dueDate: fieldErrors.dueDate,
  };
}

export function getReassignFieldErrors(
  fieldErrors: Record<string, string[] | undefined>,
): FollowUpReassignFieldErrors {
  return {
    assignedToUserId: fieldErrors.assignedToUserId,
  };
}

export async function runFollowUpRecordAction(
  followUpId: string,
  mutation: (input: {
    businessId: string;
    followUpId: string;
    actorUserId: string;
  }) => Promise<
    | {
        changed: boolean;
        locked: boolean;
        inquiryId: string | null;
        quoteId: string | null;
        status: string;
      }
    | null
  >,
  messages: {
    success: string;
    unchanged: string;
    locked: string;
    fallbackError: string;
  },
): Promise<FollowUpRecordActionState> {
  return runRecordAction<FollowUpRecordActionState, {
    changed: boolean;
    locked: boolean;
    inquiryId: string | null;
    quoteId: string | null;
    status: string;
  }>({
    runMutation: ({ businessId, actorUserId }) =>
      mutation({ businessId, followUpId, actorUserId }),
    missingError: "That follow-up could not be found.",
    lockedError: (result) => (result.locked ? messages.locked : null),
    isSuccessful: (result) => result.changed,
    invalidate: (result, businessId) =>
      updateCacheTags(
        getFollowUpMutationCacheTags({
          businessId,
          inquiryId: result.inquiryId,
          quoteId: result.quoteId,
        }),
      ),
    messages: {
      success: messages.success,
      unchanged: messages.unchanged,
      fallbackError: messages.fallbackError,
      genericError: "We couldn't update that follow-up right now.",
    },
  });
}
