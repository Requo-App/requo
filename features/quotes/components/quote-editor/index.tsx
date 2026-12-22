"use client";

import dynamic from "next/dynamic";
import { useActionState, useEffect } from "react";
import { toast } from "@/components/shared/notify";

import { DashboardSidebarStack } from "@/components/shared/dashboard-layout";
import { FloatingFormActions } from "@/components/shared/floating-form-actions";
import { QuotePreview } from "@/features/quotes/components/quote-preview";
import type {
  QuoteEditorActionState,
} from "@/features/quotes/types";
import { createQuoteEditorLineItem } from "@/features/quotes/utils";
import { ApplyTemplateConfirmDialog } from "@/features/quotes/components/apply-template-confirm-dialog";
import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";
import { getUserSafeErrorMessage } from "@/lib/action-state";
import { cn } from "@/lib/utils";

import type { QuoteEditorProps } from "./types";
import { cloneQuoteEditorValues } from "./utils";
import { QuoteDetailsSection } from "./details-section";
import { QuoteLineItemsSection } from "./line-items-section";
import { QuotePricingNotesSection } from "./pricing-notes-section";
import { useQuoteEditorAiDraft } from "./use-ai-draft";
import { useQuoteEditorLineItems } from "./use-line-items";
import { useQuoteEditorValues } from "./use-editor-values";
import { useQuoteEditorDerived } from "./use-editor-derived";
import { useQuoteEditorTemplateActions } from "./use-editor-template";

const initialState: QuoteEditorActionState = {};
const LazyQuoteLibrarySheet = dynamic(() =>
  import("@/features/quotes/components/quote-library-sheet").then(
    (module) => module.QuoteLibrarySheet,
  ),
);

export function QuoteEditor({
  action,
  businessDefaults,
  businessName,
  businessSlug,
  businessLogoStoragePath,
  currency,
  initialValues,
  linkedInquiry,
  pricingLibrary,
  quoteNumber,
  revisionComment,
  showFloatingUnsavedChanges = false,
  submitLabel,
  submitPendingLabel,
  canUseAiGenerator = false,
  canUseQuoteLibrary = false,
}: QuoteEditorProps) {
  const { scheduleRefresh } = useDeferredRefresh();
  const customerFieldsLocked = !!linkedInquiry;
  const values = useQuoteEditorValues(initialValues);
  const {
    aiClarificationMessage,
    aiGenerationId,
    aiMissingInfo,
    aiReadiness,
    customerContactHandle,
    customerContactMethod,
    customerName,
    discount,
    discountType,
    hasLoadedLibrary,
    isAiGenerating,
    isLibraryOpen,
    items,
    libraryInitialTab,
    notes,
    pendingTemplateEntry,
    prefersReducedMotion,
    setAiClarificationMessage,
    setAiGenerationId,
    setAiMissingInfo,
    setAiReadiness,
    setCustomerContactHandle,
    setCustomerContactMethod,
    setCustomerName,
    setDiscount,
    setDiscountType,
    setHasLoadedLibrary,
    setIsAiGenerating,
    setIsLibraryOpen,
    setItems,
    setLibraryInitialTab,
    setNotes,
    setSavedValues,
    setTax,
    setTaxType,
    setTerms,
    setTitle,
    setValidUntil,
    submittedValuesRef,
    tax,
    taxLabel,
    taxType,
    terms,
    title,
    validUntil,
  } = values;
  const {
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
  } = useQuoteEditorDerived({ showFloatingUnsavedChanges, values });

  // The header Send button lives outside this form, so surface the dirty
  // state on <html> for the send dialog to guard against sending unsaved
  // (stale) quote values.
  useEffect(() => {
    if (hasUnsavedChanges) {
      document.documentElement.dataset.quoteEditorDirty = "true";
    } else {
      delete document.documentElement.dataset.quoteEditorDirty;
    }
    return () => {
      delete document.documentElement.dataset.quoteEditorDirty;
    };
  }, [hasUnsavedChanges]);

  const [state, formAction, isPending] = useActionState(
    async (prevState: QuoteEditorActionState, formData: FormData) => {
      const nextState = await action(prevState, formData);
      const firstFieldError = nextState.fieldErrors
        ? Object.values(nextState.fieldErrors).find((errors) => errors?.[0])?.[0]
        : undefined;

      if (nextState.success) {
        toast.success(nextState.success);
        // The quote totals, the send panel and the follow-up summary all live
        // in server-rendered regions on this route. Without a refresh they keep
        // showing the pre-save values (including a stale total).
        scheduleRefresh();
      }

      if (firstFieldError || nextState.error) {
        toast.error(
          getUserSafeErrorMessage(
            new Error(firstFieldError ?? nextState.error ?? ""),
            "Check the form and try again.",
          ),
        );
      }

      if (nextState.success && showFloatingUnsavedChanges) {
        setSavedValues(cloneQuoteEditorValues(submittedValuesRef.current));
      }

      return nextState;
    },
    initialState,
  );

  const {
    clearLineItemTimers,
    insertPricingEntry,
    removeItem,
    saveLineItemToPricing,
    scheduleItemEnter,
    updateItem,
  } = useQuoteEditorLineItems({
    currency,
    items,
    prefersReducedMotion,
    scheduleRefresh,
    setIsLibraryOpen,
    setItems,
  });
  const { generateWithAi } = useQuoteEditorAiDraft({
    aiClarificationMessage,
    businessSlug,
    clearLineItemTimers,
    items,
    linkedInquiry,
    notes,
    revisionComment,
    scheduleItemEnter,
    setAiClarificationMessage: setAiClarificationMessage,
    setAiGenerationId,
    setAiMissingInfo,
    setAiReadiness,
    setIsAiGenerating,
    setItems,
    title,
  });

  const {
    applyTemplate,
    handleCancelChanges,
    handleCancelTemplateApply,
    handleConfirmTemplateApply,
    handleLibraryOpenChange,
  } = useQuoteEditorTemplateActions({
    businessDefaults,
    clearLineItemTimers,
    values,
  });

  return (
    <form
      action={formAction}
      className={cn(
        "dashboard-detail-layout items-start xl:grid-cols-[minmax(0,1.08fr)_0.92fr]",
        shouldRenderFloatingActions && "pb-28",
      )}
      onSubmitCapture={() => {
        submittedValuesRef.current = cloneQuoteEditorValues(currentValues);
      }}
    >
      <input name="items" type="hidden" value={JSON.stringify(serializedItems)} />
      <input name="aiReadiness" type="hidden" value={aiReadiness ?? ""} />
      <input name="aiGenerationId" type="hidden" value={aiGenerationId ?? ""} />
      <input name="aiMissingInfo" type="hidden" value={JSON.stringify(aiMissingInfo)} />
      <input name="customerEmail" type="hidden" value={effectiveCustomerEmail ?? ""} />
      <input name="notes" type="hidden" value={notes} />

      <DashboardSidebarStack className="min-w-0">
        <QuoteDetailsSection
          businessSlug={businessSlug}
          currency={currency}
          customerContactHandle={customerContactHandle}
          customerContactMethod={customerContactMethod}
          customerFieldsLocked={customerFieldsLocked}
          customerName={customerName}
          fieldErrors={state.fieldErrors}
          isPending={isPending}
          linkedInquiry={linkedInquiry}
          quoteNumber={quoteNumber}
          setCustomerContactHandle={setCustomerContactHandle}
          setCustomerContactMethod={setCustomerContactMethod}
          setCustomerName={setCustomerName}
          setTitle={setTitle}
          title={title}
        />
        <QuoteLineItemsSection
          aiClarificationMessage={aiClarificationMessage}
          aiGenerateDisabled={
            isPending ||
            isAiGenerating ||
            (!linkedInquiry && !title.trim() && !notes.trim())
          }
          aiMissingInfo={aiMissingInfo}
          canRemoveItems={visibleItems.length > 1}
          canSaveToPricing={canUseQuoteLibrary}
          canUseAiGenerator={canUseAiGenerator}
          currency={currency}
          isAiGenerating={isAiGenerating}
          isPending={isPending}
          items={items}
          itemsNeedingReview={itemsNeedingReview}
          onAddItem={() => {
            const nextItem = createQuoteEditorLineItem();
            setItems((currentItems) => [...currentItems, nextItem]);
            scheduleItemEnter(nextItem.id);
          }}
          onGenerateWithAi={generateWithAi}
          onOpenPricingLibrary={() => handleLibraryOpenChange(true)}
          onOpenTemplateLibrary={() => {
            setLibraryInitialTab("template");
            setHasLoadedLibrary(true);
            setIsLibraryOpen(true);
          }}
          onRemove={removeItem}
          onReorder={setItems}
          onSaveToPricing={saveLineItemToPricing}
          onUpdate={updateItem}
          pricingLibrary={pricingLibrary}
          totals={totals}
        />
        <QuotePricingNotesSection
          currency={currency}
          discount={discount}
          discountType={discountType}
          fieldErrors={state.fieldErrors}
          isPending={isPending}
          notes={notes}
          setDiscount={setDiscount}
          setDiscountType={setDiscountType}
          setNotes={setNotes}
          setTax={setTax}
          setTaxType={setTaxType}
          setTerms={setTerms}
          setValidUntil={setValidUntil}
          showFloatingUnsavedChanges={!!showFloatingUnsavedChanges}
          submitLabel={submitLabel}
          submitPendingLabel={submitPendingLabel}
          tax={tax}
          taxLabel={taxLabel}
          taxType={taxType}
          terms={terms}
          validUntil={validUntil}
        />
      </DashboardSidebarStack>

      <FloatingFormActions
        disableSubmit={!hasUnsavedChanges}
        isPending={isPending}
        message="You have unsaved quote changes."
        onCancel={handleCancelChanges}
        state={floatingActionsState}
        submitLabel={submitLabel}
        submitPendingLabel={submitPendingLabel}
        visible={shouldRenderFloatingActions}
      />

      {hasLoadedLibrary ? (
        <LazyQuoteLibrarySheet
          currency={currency}
          entries={pricingLibrary}
          initialTab={libraryInitialTab}
          items={items}
          onInsert={insertPricingEntry}
          onApplyTemplate={applyTemplate}
          open={isLibraryOpen}
          onOpenChange={handleLibraryOpenChange}
        />
      ) : null}

      <ApplyTemplateConfirmDialog
        open={pendingTemplateEntry !== null}
        templateName={pendingTemplateEntry?.name ?? ""}
        onConfirm={handleConfirmTemplateApply}
        onCancel={handleCancelTemplateApply}
      />

      <QuotePreview
        businessName={businessName}
        businessLogoStoragePath={businessLogoStoragePath}
        businessSlug={businessSlug}
        quoteNumber={quoteNumber ?? "Assigned after save"}
        title={title || "Untitled quote"}
        customerName={customerName || "Customer name"}
        customerEmail={effectiveCustomerEmail}
        currency={currency}
        validUntil={validUntil}
        notes={notes}
        terms={terms}
        items={previewItems}
        subtotalInCents={totals.subtotalInCents}
        discountInCents={totals.discountInCents}
        taxInCents={totals.taxInCents}
        taxLabel={taxLabel || undefined}
        totalInCents={totals.totalInCents}
        className="xl:sticky xl:top-6 xl:self-start"
      />
    </form>
  );
}
