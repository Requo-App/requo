"use server";

import { getValidationActionState } from "@/lib/action-state";
import {
  updateCacheTags,
} from "@/lib/cache/business-tags";
import { getMemberBusinessActionContext } from "@/lib/db/business-access";
import {
  createFollowUpForBusiness,
  FollowUpCreateValidationError,
} from "@/features/follow-ups/mutations";
import {
  followUpCreateSchema,
} from "@/features/follow-ups/schemas";
import type {
  FollowUpCreateActionState,
} from "@/features/follow-ups/types";
import {
  getCreateFieldErrors,
  getFollowUpMutationCacheTags,
} from "./actions-shared";

/** Create follow-up actions for inquiries and quotes. */

async function createFollowUpActionForRecord({
  inquiryId,
  quoteId,
  formData,
}: {
  inquiryId?: string | null;
  quoteId?: string | null;
  formData: FormData;
}): Promise<FollowUpCreateActionState> {
  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return {
      error: memberAccess.error,
    };
  }

  const { user, businessContext } = memberAccess;
  const validationResult = followUpCreateSchema.safeParse({
    title: formData.get("title"),
    reason: formData.get("reason"),
    channel: formData.get("channel"),
    category: formData.get("category") || "sales",
    sendMode: formData.get("sendMode") || "manual",
    dueDate: formData.get("dueDate"),
    recurrence: formData.get("recurrence") || "none",
    recurrenceLimit: formData.get("recurrenceLimit") || null,
    terminationCondition: formData.get("terminationCondition") || null,
  });

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Check the follow-up details and try again.",
      getCreateFieldErrors,
    );
  }

  // Automatic sending only supports email in v1 (no SMS/WhatsApp sender infra).
  if (
    validationResult.data.sendMode === "automatic" &&
    validationResult.data.channel !== "email"
  ) {
    return {
      error: "Automatic sending is only available for the email channel.",
      fieldErrors: {
        sendMode: ["Automatic sending is only available for the email channel."],
      },
    };
  }

  // Reject terminal_status condition when no linked item exists
  if (
    validationResult.data.terminationCondition === "terminal_status" &&
    !inquiryId &&
    !quoteId
  ) {
    return {
      error: "A linked inquiry or quote is required for the \u201Cuntil terminal status\u201D end condition.",
      fieldErrors: {
        terminationCondition: ["A linked inquiry or quote is required for this end condition."],
      },
    };
  }

  try {
    const result = await createFollowUpForBusiness({
      businessId: businessContext.business.id,
      inquiryId,
      quoteId,
      actorUserId: user.id,
      assignedToUserId: formData.get("assignedToUserId") as string || user.id,
      followUp: validationResult.data,
      timezone: businessContext.business.timezone,
    });

    if (!result) {
      return {
        error: "That inquiry or quote could not be found.",
      };
    }

    updateCacheTags(
      getFollowUpMutationCacheTags({
        businessId: businessContext.business.id,
        inquiryId: result.inquiryId,
        quoteId: result.quoteId,
      }),
    );

    return {
      success: "Follow-up created.",
      followUpId: result.followUpId,
    };
  } catch (error) {
    if (error instanceof FollowUpCreateValidationError) {
      return {
        error: error.message,
        fieldErrors: { [error.field]: [error.message] },
      };
    }

    console.error("Failed to create follow-up.", error);

    return {
      error: "We couldn't create that follow-up right now.",
    };
  }
}

export async function createInquiryFollowUpAction(
  inquiryId: string,
  _prevState: FollowUpCreateActionState,
  formData: FormData,
): Promise<FollowUpCreateActionState> {
  return createFollowUpActionForRecord({
    inquiryId,
    formData,
  });
}

export async function createQuoteFollowUpAction(
  quoteId: string,
  _prevState: FollowUpCreateActionState,
  formData: FormData,
): Promise<FollowUpCreateActionState> {
  return createFollowUpActionForRecord({
    quoteId,
    formData,
  });
}

