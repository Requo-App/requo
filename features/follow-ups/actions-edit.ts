"use server";

import { getValidationActionState } from "@/lib/action-state";
import {
  updateCacheTags,
} from "@/lib/cache/business-tags";
import { getMemberBusinessActionContext } from "@/lib/db/business-access";
import {
  editFollowUpForBusiness,
  FollowUpCreateValidationError,
  reassignFollowUpForBusiness,
  rescheduleFollowUpForBusiness,
} from "@/features/follow-ups/mutations";
import {
  followUpEditSchema,
  followUpReassignSchema,
  followUpRescheduleSchema,
} from "@/features/follow-ups/schemas";
import type {
  FollowUpEditActionState,
  FollowUpReassignActionState,
  FollowUpRescheduleActionState,
} from "@/features/follow-ups/types";
import {
  getEditFieldErrors,
  getFollowUpMutationCacheTags,
  getReassignFieldErrors,
  getRescheduleFieldErrors,
} from "./actions-shared";

/** Follow-up edit actions: reschedule, edit, reassign. */

export async function rescheduleFollowUpAction(
  followUpId: string,
  _prevState: FollowUpRescheduleActionState,
  formData: FormData,
): Promise<FollowUpRescheduleActionState> {
  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return {
      error: memberAccess.error,
    };
  }

  const { user, businessContext } = memberAccess;
  const validationResult = followUpRescheduleSchema.safeParse({
    dueDate: formData.get("dueDate"),
  });

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Choose a valid follow-up date.",
      getRescheduleFieldErrors,
    );
  }

  try {
    const result = await rescheduleFollowUpForBusiness({
      businessId: businessContext.business.id,
      followUpId,
      actorUserId: user.id,
      followUp: validationResult.data,
      timezone: businessContext.business.timezone,
    });

    if (!result) {
      return {
        error: "That follow-up could not be found.",
      };
    }

    updateCacheTags(
      getFollowUpMutationCacheTags({
        businessId: businessContext.business.id,
        inquiryId: result.inquiryId,
        quoteId: result.quoteId,
      }),
    );

    if (result.locked) {
      return {
        error: "Only pending follow-ups can be rescheduled.",
      };
    }

    return {
      success: "Follow-up rescheduled.",
    };
  } catch (error) {
    console.error("Failed to reschedule follow-up.", error);

    return {
      error: "We couldn't reschedule that follow-up right now.",
    };
  }
}

export async function editFollowUpAction(
  followUpId: string,
  _prevState: FollowUpEditActionState,
  formData: FormData,
): Promise<FollowUpEditActionState> {
  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return {
      error: memberAccess.error,
    };
  }

  const { user, businessContext } = memberAccess;
  const validationResult = followUpEditSchema.safeParse({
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
      getEditFieldErrors,
    );
  }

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

  try {
    const result = await editFollowUpForBusiness({
      businessId: businessContext.business.id,
      followUpId,
      actorUserId: user.id,
      followUp: validationResult.data,
      timezone: businessContext.business.timezone,
    });

    if (!result) {
      return {
        error: "That follow-up could not be found.",
      };
    }

    updateCacheTags(
      getFollowUpMutationCacheTags({
        businessId: businessContext.business.id,
        inquiryId: result.inquiryId,
        quoteId: result.quoteId,
      }),
    );

    if (result.locked) {
      return {
        error: "Only pending follow-ups can be edited.",
      };
    }

    return {
      success: "Follow-up updated.",
    };
  } catch (error) {
    if (error instanceof FollowUpCreateValidationError) {
      return {
        error: error.message,
        fieldErrors: { [error.field]: [error.message] },
      };
    }

    console.error("Failed to edit follow-up.", error);

    return {
      error: "We couldn't update that follow-up right now.",
    };
  }
}

export async function reassignFollowUpAction(
  followUpId: string,
  _prevState: FollowUpReassignActionState,
  formData: FormData,
): Promise<FollowUpReassignActionState> {
  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return {
      error: memberAccess.error,
    };
  }

  const { user, businessContext } = memberAccess;
  const validationResult = followUpReassignSchema.safeParse({
    assignedToUserId: formData.get("assignedToUserId"),
  });

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Choose a team member to assign.",
      getReassignFieldErrors,
    );
  }

  try {
    const result = await reassignFollowUpForBusiness({
      businessId: businessContext.business.id,
      followUpId,
      actorUserId: user.id,
      reassign: validationResult.data,
    });

    if (!result) {
      return {
        error: "That follow-up could not be found.",
      };
    }

    updateCacheTags(
      getFollowUpMutationCacheTags({
        businessId: businessContext.business.id,
        inquiryId: result.inquiryId,
        quoteId: result.quoteId,
      }),
    );

    if (result.locked) {
      return {
        error: "Only pending follow-ups can be reassigned.",
      };
    }

    return {
      success: result.changed ? "Follow-up reassigned." : "Already assigned to that person.",
    };
  } catch (error) {
    if (error instanceof FollowUpCreateValidationError) {
      return {
        error: error.message,
        fieldErrors: { [error.field]: [error.message] },
      };
    }

    console.error("Failed to reassign follow-up.", error);

    return {
      error: "We couldn't reassign that follow-up right now.",
    };
  }
}

// ---------------------------------------------------------------------------
// Snooze
// ---------------------------------------------------------------------------
