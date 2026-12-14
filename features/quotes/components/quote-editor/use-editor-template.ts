"use client";

import { toast } from "@/components/shared/notify";

import type {
  DashboardQuoteLibraryEntry,
  QuoteEditorValues,
} from "@/features/quotes/types";
import {
  centsToMoneyInput,
  createQuoteEditorLineItemValue,
  isQuoteEditorLineItemBlank,
  applyTemplateToQuoteForm,
} from "@/features/quotes/utils";

import type { QuoteEditorProps } from "./types";
import type { QuoteEditorValuesState } from "./use-editor-values";

/** Template apply/cancel flows plus editor reset and library open handling. */
export function useQuoteEditorTemplateActions({
  values,
  businessDefaults,
  clearLineItemTimers,
}: {
  values: QuoteEditorValuesState;
  businessDefaults: QuoteEditorProps["businessDefaults"];
  clearLineItemTimers: () => void;
}) {
  const {
    items,
    pendingTemplateEntry,
    savedValues,
    setAiClarificationMessage,
    setAiGenerationId,
    setAiMissingInfo,
    setAiReadiness,
    setCustomerContactHandle,
    setCustomerContactMethod,
    setCustomerEmail,
    setCustomerName,
    setDiscount,
    setDiscountType,
    setHasLoadedLibrary,
    setIsLibraryOpen,
    setItems,
    setLibraryInitialTab,
    setNotes,
    setPendingTemplateEntry,
    setTax,
    setTaxLabel,
    setTaxType,
    setTerms,
    setTitle,
    setValidUntil,
    title,
  } = values;

  function resetEditor(values: QuoteEditorValues) {
    clearLineItemTimers();
    setTitle(values.title);
    setCustomerName(values.customerName);
    setCustomerEmail(values.customerEmail ?? "");
    setCustomerContactMethod(values.customerContactMethod);
    setCustomerContactHandle(values.customerContactHandle);
    setNotes(values.notes);
    setTerms(values.terms);
    setValidUntil(values.validUntil);
    setDiscount(values.discount);
    setDiscountType(values.discountType);
    setTax(values.tax);
    setTaxType(values.taxType);
    setTaxLabel(values.taxLabel);
    setItems(values.items.map((item) => ({ ...item })));
    setAiMissingInfo([]);
    setAiReadiness(null);
    setAiGenerationId(null);
    setAiClarificationMessage(null);
  }

  function handleCancelChanges() {
    resetEditor(savedValues);
  }

  function handleLibraryOpenChange(open: boolean) {
    if (open) {
      setHasLoadedLibrary(true);
    } else {
      setLibraryInitialTab(null);
    }

    setIsLibraryOpen(open);
  }

  function applyTemplate(entry: DashboardQuoteLibraryEntry) {
    if (entry.kind !== "template" || !entry.title || !entry.validityDays) {
      return;
    }

    // Check if the form has meaningful content that would be lost
    const hasContent =
      title.trim() !== "" ||
      items.some((item) => !isQuoteEditorLineItemBlank(item));

    if (hasContent) {
      // Show confirmation dialog
      setPendingTemplateEntry(entry);
      return;
    }

    executeTemplateApply(entry);
  }

  function executeTemplateApply(entry: DashboardQuoteLibraryEntry) {
    if (!entry.title || !entry.validityDays) {
      return;
    }

    const templateData = {
      title: entry.title,
      notes: entry.notes,
      terms: entry.terms,
      validityDays: entry.validityDays,
      items: entry.items.map((item) => ({
        id: crypto.randomUUID(),
        description: item.description,
        quantity: item.quantity,
        unitPriceInCents: item.unitPriceInCents,
      })),
    };

    const applied = applyTemplateToQuoteForm(templateData, businessDefaults);

    clearLineItemTimers();
    setTitle(applied.title);
    setNotes(applied.notes);
    setTerms(applied.terms);
    setValidUntil(applied.validUntil);
    setItems(
      applied.items.map((item) =>
        createQuoteEditorLineItemValue({
          description: item.description,
          quantity: String(item.quantity),
          unitPrice: centsToMoneyInput(item.unitPriceInCents),
        }),
      ),
    );
    setIsLibraryOpen(false);
    setPendingTemplateEntry(null);
    toast.success(`Template "${entry.name}" applied.`);
  }

  function handleConfirmTemplateApply() {
    if (pendingTemplateEntry) {
      executeTemplateApply(pendingTemplateEntry);
    }
  }

  function handleCancelTemplateApply() {
    setPendingTemplateEntry(null);
  }

  return {
    applyTemplate,
    handleCancelChanges,
    handleCancelTemplateApply,
    handleConfirmTemplateApply,
    handleLibraryOpenChange,
  };
}
