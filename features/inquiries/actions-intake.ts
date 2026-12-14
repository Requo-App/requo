"use server";

/** Intake-field completion action. */

import { z } from "zod";

import {
  updateCacheTags,
} from "@/lib/cache/business-tags";
import {
  getMemberBusinessActionContext,
} from "@/lib/db/business-access";
import {
  completeInquiryIntakeFieldsForBusiness,
} from "@/features/inquiries/mutations";
import type {
  InquiryIntakeCompletionActionState,
} from "@/features/inquiries/types";

import {
  getInquiryMutationCacheTags,
  getTextValue,
} from "./actions-shared";
const inquiryIntakeCompletionSchema = z.object({
  fieldIds: z.array(z.string().trim().min(1).max(160)).min(1).max(24),
});

export async function completeInquiryIntakeAction(
  inquiryId: string,
  _prevState: InquiryIntakeCompletionActionState,
  formData: FormData,
): Promise<InquiryIntakeCompletionActionState> {
  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return { error: memberAccess.error };
  }

  const { user, businessContext } = memberAccess;
  let parsedFieldIds: unknown;

  try {
    parsedFieldIds = JSON.parse(
      getTextValue(formData, "fieldIds") ?? "[]",
    ) as unknown;
  } catch {
    return { error: "We couldn't read the required fields. Reload and try again." };
  }

  const validationResult = inquiryIntakeCompletionSchema.safeParse({
    fieldIds: parsedFieldIds,
  });

  if (!validationResult.success) {
    return {
      error:
        validationResult.error.issues[0]?.message ??
        "We couldn't read the required fields. Reload and try again.",
    };
  }

  const values = Object.fromEntries(
    validationResult.data.fieldIds.map((fieldId) => [
      fieldId,
      getTextValue(formData, fieldId) ?? "",
    ]),
  );

  try {
    const result = await completeInquiryIntakeFieldsForBusiness({
      businessId: businessContext.business.id,
      inquiryId,
      actorUserId: user.id,
      values,
    });

    if (!result) {
      return { error: "That inquiry could not be found." };
    }

    if (result.locked) {
      return {
        error: "Archived inquiries can't be updated. Restore it first.",
      };
    }

    if (!result.updated) {
      return {
        error: "Enter a value for at least one missing detail.",
      };
    }

    updateCacheTags(
      getInquiryMutationCacheTags(businessContext.business.id, inquiryId),
    );

    return {
      success:
        result.updatedFields.length === 1
          ? `Saved ${result.updatedFields[0]}.`
          : `Saved ${result.updatedFields.length} required details.`,
    };
  } catch (error) {
    console.error("Failed to complete inquiry intake fields.", error);

    return {
      error: "We couldn't save those details right now.",
    };
  }
}

