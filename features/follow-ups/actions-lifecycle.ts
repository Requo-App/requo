"use server";

import { getValidationActionState } from "@/lib/action-state";
import {
  updateCacheTags,
} from "@/lib/cache/business-tags";
import { getMemberBusinessActionContext } from "@/lib/db/business-access";
import { parseFollowUpDateTimeInput } from "@/features/follow-ups/utils";
import {
  completeFollowUpForBusiness,
  deleteFollowUpForBusiness,
  skipFollowUpForBusiness,
  snoozeFollowUpForBusiness,
} from "@/features/follow-ups/mutations";
import {
  followUpCompleteSchema,
  followUpSnoozeSchema,
} from "@/features/follow-ups/schemas";
import type {
  FollowUpCompleteActionState,
  FollowUpDeleteActionState,
  FollowUpRecordActionState,
  FollowUpSnoozeActionState,
} from "@/features/follow-ups/types";
import {
  getFollowUpMutationCacheTags,
  runFollowUpRecordAction,
} from "./actions-shared";

/** Follow-up lifecycle actions: complete, skip, delete, snooze. */

export async function completeFollowUpAction(
  followUpId: string,
  _prevState: FollowUpCompleteActionState,
  formData: FormData,
): Promise<FollowUpCompleteActionState> {
  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return { error: memberAccess.error };
  }

  const { user, businessContext } = memberAccess;
  const parsed = followUpCompleteSchema.safeParse({
    completionNote: formData.get("completionNote"),
  });

  if (!parsed.success) {
    return getValidationActionState(
      parsed.error,
      "Check the completion note and try again.",
      (fieldErrors) => ({ completionNote: fieldErrors.completionNote }),
    );
  }

  const completionNote = parsed.data.completionNote;

  try {
    const result = await completeFollowUpForBusiness({
      businessId: businessContext.business.id,
      followUpId,
      actorUserId: user.id,
      completionNote,
      timezone: businessContext.business.timezone,
    });

    if (!result) {
      return { error: "That follow-up could not be found." };
    }

    updateCacheTags(
      getFollowUpMutationCacheTags({
        businessId: businessContext.business.id,
        inquiryId: result.inquiryId,
        quoteId: result.quoteId,
      }),
    );

    if (result.locked) {
      return { error: "Only pending follow-ups can be completed." };
    }

    return {
      success: result.changed ? "Follow-up marked done." : "Follow-up is already completed.",
    };
  } catch (error) {
    console.error("Failed to complete follow-up.", error);
    return { error: "We couldn't update that follow-up right now." };
  }
}

export async function skipFollowUpAction(
  followUpId: string,
  _prevState: FollowUpRecordActionState,
  _formData: FormData,
): Promise<FollowUpRecordActionState> {
  void _prevState;
  void _formData;

  return runFollowUpRecordAction(followUpId, skipFollowUpForBusiness, {
    success: "Follow-up skipped.",
    unchanged: "Follow-up is already skipped.",
    locked: "Only pending follow-ups can be skipped.",
    fallbackError: "Failed to skip follow-up.",
  });
}

export async function deleteFollowUpAction(
  followUpId: string,
  _prevState: FollowUpDeleteActionState,
  _formData: FormData,
): Promise<FollowUpDeleteActionState> {
  void _prevState;
  void _formData;

  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return {
      error: memberAccess.error,
    };
  }

  const { user, businessContext } = memberAccess;

  try {
    const result = await deleteFollowUpForBusiness({
      businessId: businessContext.business.id,
      followUpId,
      actorUserId: user.id,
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

    return {
      success: result.changed ? "Follow-up deleted." : "Follow-up was already deleted.",
    };
  } catch (error) {
    console.error("Failed to delete follow-up.", error);

    return {
      error: "We couldn't delete that follow-up right now.",
    };
  }
}

export async function snoozeFollowUpAction(
  followUpId: string,
  _prevState: FollowUpSnoozeActionState,
  formData: FormData,
): Promise<FollowUpSnoozeActionState> {
  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return { error: memberAccess.error };
  }

  const { user, businessContext } = memberAccess;
  const validationResult = followUpSnoozeSchema.safeParse({
    snoozedUntil: formData.get("snoozedUntil"),
  });

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Choose a valid snooze time.",
      (fieldErrors) => ({ snoozedUntil: fieldErrors.snoozedUntil }),
    );
  }

  const snoozedUntil = parseFollowUpDateTimeInput(
    validationResult.data.snoozedUntil,
    businessContext.business.timezone,
  );

  try {
    const result = await snoozeFollowUpForBusiness({
      businessId: businessContext.business.id,
      followUpId,
      actorUserId: user.id,
      snoozedUntil,
      timezone: businessContext.business.timezone,
    });

    if (!result) {
      return { error: "That follow-up could not be found." };
    }

    updateCacheTags(
      getFollowUpMutationCacheTags({
        businessId: businessContext.business.id,
        inquiryId: result.inquiryId,
        quoteId: result.quoteId,
      }),
    );

    if (result.locked) {
      return { error: "Only pending follow-ups can be snoozed." };
    }

    return { success: "Follow-up snoozed." };
  } catch (error) {
    console.error("Failed to snooze follow-up.", error);
    return { error: "We couldn't snooze that follow-up right now." };
  }
}

// ---------------------------------------------------------------------------
// Bulk Complete
// ---------------------------------------------------------------------------

