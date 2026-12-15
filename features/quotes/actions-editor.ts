"use server";

/** Quote editor server actions: create and update drafts. */

import { redirect } from "next/navigation";

import {
  getValidationActionState,
} from "@/lib/action-state";
import {
  invalidateCacheTags,
} from "@/lib/cache/business-tags";
import {
  getMemberBusinessActionContext,
} from "@/lib/db/business-access";
import {
  createQuoteForBusiness,
  updateQuoteForBusiness,
} from "@/features/quotes/mutations";
import {
  quoteEditorSchema,
  } from "@/features/quotes/schemas";
import {
  getBusinessQuotePath,
} from "@/features/businesses/routes";
import type {
  QuoteEditorActionState,
} from "@/features/quotes/types";

import { getQuoteMutationCacheTags } from "./actions-shared";
const initialEditorState: QuoteEditorActionState = {};

function mapQuoteEditorFieldErrors(fieldErrors: Record<string, string[] | undefined>) {
  return {
    title: fieldErrors.title,
    customerName: fieldErrors.customerName,
    customerEmail: fieldErrors.customerEmail,
    customerContactMethod: fieldErrors.customerContactMethod,
    customerContactHandle: fieldErrors.customerContactHandle,
    notes: fieldErrors.notes,
    terms: fieldErrors.terms,
    validUntil: fieldErrors.validUntil,
    // The intent-aware schema reports on `discountValue`/`taxValue` when the
    // owner expressed a percentage; the absolute paths are the fallback.
    discount: fieldErrors.discountValue ?? fieldErrors.discountInCents,
    tax: fieldErrors.taxValue ?? fieldErrors.taxInCents,
    items: fieldErrors.items,
  };
}

/**
 * The discount/tax intent the owner expressed, plus the AI provenance the
 * editor carries. The browser never dictates a persisted amount: the schema
 * derives `discountInCents`/`taxInCents` from the submitted line items, and
 * the readiness string is recomputed server-side from the saved provenance.
 */
function buildQuoteEditorPayload(formData: FormData) {
  return {
    title: formData.get("title"),
    customerName: formData.get("customerName"),
    customerEmail: formData.get("customerEmail"),
    customerContactMethod: formData.get("customerContactMethod"),
    customerContactHandle: formData.get("customerContactHandle"),
    notes: formData.get("notes"),
    terms: formData.get("terms"),
    validUntil: formData.get("validUntil"),
    discountValue: formData.get("discount"),
    discountType: formData.get("discountType"),
    taxValue: formData.get("tax"),
    taxType: formData.get("taxType"),
    taxLabel: formData.get("taxLabel"),
    items: formData.get("items"),
    aiGenerationId: formData.get("aiGenerationId"),
    aiMissingInfo: formData.get("aiMissingInfo"),
  };
}

export async function createQuoteAction(
  inquiryId: string | null,
  prevState: QuoteEditorActionState = initialEditorState,
  formData: FormData,
): Promise<QuoteEditorActionState> {
  void prevState;

  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return {
      error: memberAccess.error,
    };
  }

  const { user, businessContext } = memberAccess;

  const validationResult = quoteEditorSchema.safeParse(
    buildQuoteEditorPayload(formData),
  );

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Check the highlighted fields and try again.",
      mapQuoteEditorFieldErrors,
    );
  }

  let quotePath: string | null = null;

  try {
    const createdQuote = await createQuoteForBusiness({
      businessId: businessContext.business.id,
      actorUserId: user.id,
      currency: businessContext.business.defaultCurrency,
      inquiryId,
      quote: validationResult.data,
    });

    if (!createdQuote) {
      return {
        error: "That linked inquiry could not be found.",
      };
    }

    invalidateCacheTags(
      getQuoteMutationCacheTags(
        businessContext.business.id,
        createdQuote.id,
        inquiryId,
      ),
    );

    quotePath = getBusinessQuotePath(
      businessContext.business.slug,
      createdQuote.id,
    );
  } catch (error) {
    console.error("Failed to create quote.", error);

    return {
      error: "We couldn't create that quote right now.",
    };
  }

  if (quotePath) {
    redirect(quotePath);
  }

  return {
    error: "We couldn't create that quote right now.",
  };
}

export async function updateQuoteAction(
  quoteId: string,
  prevState: QuoteEditorActionState = initialEditorState,
  formData: FormData,
): Promise<QuoteEditorActionState> {
  void prevState;

  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return {
      error: memberAccess.error,
    };
  }

  const { user, businessContext } = memberAccess;
  const validationResult = quoteEditorSchema.safeParse(
    buildQuoteEditorPayload(formData),
  );

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Check the highlighted fields and try again.",
      mapQuoteEditorFieldErrors,
    );
  }

  try {
    const result = await updateQuoteForBusiness({
      businessId: businessContext.business.id,
      quoteId,
      actorUserId: user.id,
      quote: validationResult.data,
    });

    if (!result) {
      return {
        error: "That quote could not be found.",
      };
    }

    if (result.locked) {
      return {
        error: "Only draft quotes can be edited.",
      };
    }

    invalidateCacheTags(
      getQuoteMutationCacheTags(businessContext.business.id, quoteId),
    );

    return {
      success: "Draft quote saved.",
    };
  } catch (error) {
    console.error("Failed to update quote.", error);

    return {
      error: "We couldn't save that quote right now.",
    };
  }
}

