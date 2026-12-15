"use server";

/** Inquiry status-change action. */

import { getValidationActionState } from "@/lib/action-state";
import {
  updateCacheTags,
} from "@/lib/cache/business-tags";
import {
  getMemberBusinessActionContext,
} from "@/lib/db/business-access";
import {
  changeInquiryStatusForBusiness,
} from "@/features/inquiries/mutations";
import {
  inquiryStatusChangeSchema,
} from "@/features/inquiries/schemas";
import type {
  InquiryStatusActionState,
} from "@/features/inquiries/types";
import {
  getInquiryStatusLabel,
} from "@/features/inquiries/utils";

import {
  getInquiryMutationCacheTags,
} from "./actions-shared";
export async function changeInquiryStatusAction(
  inquiryId: string,
  _prevState: InquiryStatusActionState,
  formData: FormData,
): Promise<InquiryStatusActionState> {
  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return {
      error: memberAccess.error,
    };
  }

  const { user, businessContext } = memberAccess;

  const validationResult = inquiryStatusChangeSchema.safeParse({
    status: formData.get("status"),
  });

  if (!validationResult.success) {
    return getValidationActionState(validationResult.error, "Choose a valid status.");
  }

  try {
    const result = await changeInquiryStatusForBusiness({
      businessId: businessContext.business.id,
      inquiryId,
      actorUserId: user.id,
      nextStatus: validationResult.data.status,
    });

    if (!result) {
      return {
        error: "That inquiry could not be found.",
      };
    }

    updateCacheTags(getInquiryMutationCacheTags(businessContext.business.id, inquiryId));
    if (result.locked) {
      return {
        error: "Unarchive this inquiry before updating its workflow status.",
      };
    }

    if (!result.changed) {
      return {
        success: `Inquiry is already ${getInquiryStatusLabel(
          result.effectiveStatus ?? result.nextStatus,
        )}.`,
      };
    }

    return {
      success: `Inquiry moved to ${getInquiryStatusLabel(
        result.effectiveStatus ?? result.nextStatus,
      )}.`,
    };
  } catch (error) {
    console.error("Failed to change inquiry status.", error);

    return {
      error: "We couldn't update the inquiry status right now.",
    };
  }
}

