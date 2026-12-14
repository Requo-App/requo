"use client";

import { useDeferredValue, useMemo } from "react";

import type { QuoteEditorValues } from "@/features/quotes/types";
import { calculateQuoteEditorTotals } from "@/features/quotes/utils";
import {
  useFloatingUnsavedChanges,
} from "@/components/shared/floating-form-actions";

import {
  areQuoteEditorValuesEqual,
  getVisibleEditorItems,
  getQuotePreviewItems,
  getEffectiveCustomerEmail,
} from "./utils";
import type { QuoteEditorValuesState } from "./use-editor-values";

/** Derived editor values: visible/deferred items, preview items, totals, unsaved tracking. */
export function useQuoteEditorDerived({
  values,
  showFloatingUnsavedChanges,
}: {
  values: QuoteEditorValuesState;
  showFloatingUnsavedChanges: boolean;
}) {
  const {
    customerContactHandle,
    customerContactMethod,
    customerEmail,
    customerName,
    discount,
    discountType,
    items,
    notes,
    savedValues,
    tax,
    taxLabel,
    taxType,
    terms,
    title,
    validUntil,
  } = values;

  const visibleItems = useMemo(() => getVisibleEditorItems(items), [items]);
  const deferredVisibleItems = useDeferredValue(visibleItems);
  const deferredDiscount = useDeferredValue(discount);
  const deferredDiscountType = useDeferredValue(discountType);
  const deferredTax = useDeferredValue(tax);
  const deferredTaxType = useDeferredValue(taxType);
  const serializedItems = useMemo(
    () =>
      visibleItems.map((item) => ({
        id: item.id,
        description: item.description,
        quantity: item.quantity,
        unitPriceInCents: item.unitPrice,
        aiReview: item.aiReview ?? undefined,
        aiProductStatus: item.aiProductStatus ?? undefined,
        aiProductLibraryEntryId: item.aiProductLibraryEntryId ?? undefined,
        aiProductLibraryItemId: item.aiProductLibraryItemId ?? undefined,
        aiEvidence: item.aiEvidence ?? undefined,
      })),
    [visibleItems],
  );
  const previewItems = useMemo(
    () => getQuotePreviewItems(deferredVisibleItems),
    [deferredVisibleItems],
  );
  const totals = useMemo(
    () => calculateQuoteEditorTotals(deferredVisibleItems, deferredDiscount, deferredDiscountType, deferredTax, deferredTaxType),
    [deferredDiscount, deferredDiscountType, deferredTax, deferredTaxType, deferredVisibleItems],
  );
  const itemsNeedingReview = useMemo(
    () =>
      visibleItems.filter((item) => {
        if (!item.aiReview?.reviewStatus) return false;
        return (
          item.aiReview.reviewStatus === "needs_review" ||
          item.aiReview.reviewStatus === "no_pricing_found"
        );
      }),
    [visibleItems],
  );
    const currentValues = useMemo<QuoteEditorValues>(
    () => ({
      title,
      customerName,
      customerEmail: getEffectiveCustomerEmail({
        customerEmail,
        customerContactMethod,
        customerContactHandle,
      }),
      customerContactMethod,
      customerContactHandle,
      notes,
      terms,
      validUntil,
      discount,
      discountType,
      tax,
      taxType,
      taxLabel,
      items: visibleItems,
    }),
    [customerEmail, customerContactMethod, customerContactHandle, customerName, discount, discountType, tax, taxType, taxLabel, notes, terms, title, validUntil, visibleItems],
  );
  const effectiveCustomerEmail = currentValues.customerEmail;
  const hasUnsavedChanges =
    showFloatingUnsavedChanges &&
    !areQuoteEditorValuesEqual(currentValues, savedValues);
  const { shouldRenderFloatingActions, floatingActionsState } =
    useFloatingUnsavedChanges(hasUnsavedChanges);

  return {
    currentValues,
    effectiveCustomerEmail,
    floatingActionsState,
    hasUnsavedChanges,
    itemsNeedingReview,
    previewItems,
    serializedItems,
    shouldRenderFloatingActions,
    totals,
    visibleItems,
  };
}
