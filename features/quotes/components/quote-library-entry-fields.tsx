"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { FormActions } from "@/components/shared/form-layout";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { DialogBody, DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type {
  QuoteLibraryActionState,
  QuoteLibraryEditorValues,
  QuoteLibraryEntryKind,
} from "@/features/quotes/types";
import {
  centsToMoneyInput,
  createQuoteEditorLineItem,
  createQuoteEditorLineItemValue,
} from "@/features/quotes/utils";

import { QuoteLibraryEntryLineItems } from "./quote-library-entry-line-items";
import { QuoteLibraryTemplateFields } from "./quote-library-entry-template-fields";
import {
  LINE_ITEM_ENTER_DURATION_MS,
  LINE_ITEM_EXIT_DURATION_MS,
  quoteLibraryKindOptions,
  type EditorLineItem,
  type QuoteLibraryBlockReference,
} from "./quote-library-entry-form-utils";

/** Quote library entry form fields: kind/name/template inputs and line-item editor. */

export function QuoteLibraryEntryFormFields({
  aboveFields,
  availableBlocks,
  cancelLabel,
  fixedKind,
  idPrefix,
  initialValues,
  isPending,
  layout,
  onCancel,
  state,
  submitLabel,
  submitPendingLabel,
}: {
  aboveFields?: ReactNode;
  availableBlocks?: ReadonlyArray<QuoteLibraryBlockReference>;
  cancelLabel: string;
  fixedKind?: QuoteLibraryEntryKind;
  idPrefix: string;
  initialValues?: QuoteLibraryEditorValues;
  isPending: boolean;
  layout: "inline" | "dialog";
  onCancel?: () => void;
  state: QuoteLibraryActionState;
  submitLabel: string;
  submitPendingLabel: string;
}) {
  const stableItemSeed = useId().replace(/:/g, "");
  const [kind, setKind] = useState(initialValues?.kind ?? fixedKind ?? "block");
  const [name, setName] = useState(initialValues?.name ?? "");
  const [templateTitle, setTemplateTitle] = useState(initialValues?.title ?? "");
  const [templateNotes, setTemplateNotes] = useState(initialValues?.notes ?? "");
  const [templateTerms, setTemplateTerms] = useState(initialValues?.terms ?? "");
  const [templateValidityDays, setTemplateValidityDays] = useState(initialValues?.validityDays ?? "14");
  const lineItemTimersRef = useRef<Map<string, number>>(new Map());
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [items, setItems] = useState<EditorLineItem[]>(() =>
    initialValues?.items.length
      ? initialValues.items.map((item) => ({ ...item }))
      : [
          {
            ...createQuoteEditorLineItemValue({
              id: `draft_item_${stableItemSeed}`,
            }),
          },
        ],
  );
  const visibleItems = items.filter((item) => item.motionState !== "exiting");
  const serializedItems = visibleItems.map((item) => ({
    id: item.id,
    description: item.description,
    quantity: item.quantity,
    unitPriceInCents: item.unitPrice,
  }));

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPrefersReducedMotion(mediaQuery.matches);
    update();
    mediaQuery.addEventListener("change", update);
    return () => mediaQuery.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const lineItemTimers = lineItemTimersRef.current;

    return () => {
      for (const timeoutId of lineItemTimers.values()) {
        window.clearTimeout(timeoutId);
      }

      lineItemTimers.clear();
    };
  }, []);

  function scheduleLineItemTimeout(
    itemId: string,
    callback: () => void,
    duration: number,
  ) {
    const lineItemTimers = lineItemTimersRef.current;
    const existingTimer = lineItemTimers.get(itemId);

    if (existingTimer) {
      window.clearTimeout(existingTimer);
    }

    const timeoutId = window.setTimeout(() => {
      callback();
      lineItemTimers.delete(itemId);
    }, prefersReducedMotion ? 0 : duration);

    lineItemTimers.set(itemId, timeoutId);
  }

  function scheduleItemEnter(itemId: string) {
    scheduleLineItemTimeout(
      itemId,
      () =>
        setItems((currentItems) =>
          currentItems.map((item) =>
            item.id === itemId ? { ...item, motionState: undefined } : item,
          ),
        ),
      LINE_ITEM_ENTER_DURATION_MS,
    );
  }

  function updateItem(
    itemId: string,
    patch: Partial<EditorLineItem>,
  ) {
    setItems((currentItems) =>
      currentItems.map((item) =>
        item.id === itemId ? { ...item, ...patch } : item,
      ),
    );
  }

  function removeItem(itemId: string) {
    if (visibleItems.length === 1) {
      return;
    }

    const currentItem = items.find((item) => item.id === itemId);

    if (!currentItem || currentItem.motionState === "exiting") {
      return;
    }

    setItems((currentItems) =>
      currentItems.map((item) =>
        item.id === itemId ? { ...item, motionState: "exiting" } : item,
      ),
    );

    scheduleLineItemTimeout(
      itemId,
      () =>
        setItems((currentItems) =>
          currentItems.filter((item) => item.id !== itemId),
        ),
      LINE_ITEM_EXIT_DURATION_MS,
    );
  }

  function addItem() {
    const nextItem = {
      ...createQuoteEditorLineItem(),
      motionState: "entering" as const,
    };

    setItems((currentItems) => [...currentItems, nextItem]);
    scheduleItemEnter(nextItem.id);
  }

  function appendItemsFromBlock(block: QuoteLibraryBlockReference) {
    if (block.items.length === 0) {
      return;
    }

    const newItems: EditorLineItem[] = block.items.map((item) => ({
      ...createQuoteEditorLineItemValue({
        description: item.description,
        quantity: String(item.quantity),
        unitPrice: centsToMoneyInput(item.unitPriceInCents),
      }),
      motionState: "entering",
    }));

    setItems((currentItems) => {
      // Drop the trailing blank line item (a brand-new package always seeds one
      // empty row) so the imported block lands cleanly without an empty row
      // before it. Existing filled rows are preserved.
      const trailing = currentItems[currentItems.length - 1];
      const trailingIsBlank =
        trailing &&
        trailing.motionState !== "exiting" &&
        !trailing.description.trim() &&
        !trailing.unitPrice.trim() &&
        currentItems.filter((it) => it.motionState !== "exiting").length === 1;

      const base = trailingIsBlank
        ? currentItems.slice(0, -1)
        : currentItems;

      return [...base, ...newItems];
    });

    for (const item of newItems) {
      scheduleItemEnter(item.id);
    }
  }

  function handleKindChange(nextKind: "block" | "package" | "template") {
    setKind(nextKind);

    if (nextKind === "block") {
      for (const timeoutId of lineItemTimersRef.current.values()) {
        window.clearTimeout(timeoutId);
      }

      lineItemTimersRef.current.clear();
    }

    setItems((currentItems) => {
      const activeItems = currentItems.filter(
        (item) => item.motionState !== "exiting",
      );

      if (nextKind === "block") {
        return [{ ...(activeItems[0] ?? createQuoteEditorLineItem()) }];
      }

      return activeItems.length
        ? activeItems
        : [{ ...createQuoteEditorLineItem() }];
    });
  }

  const submitButton = (
    <Button disabled={isPending} type="submit">
      {isPending ? (
        <>
          <Spinner data-icon="inline-start" aria-hidden="true" />
          {submitPendingLabel}
        </>
      ) : (
        submitLabel
      )}
    </Button>
  );

  const cancelButton = onCancel ? (
    <Button
      disabled={isPending}
      onClick={onCancel}
      type="button"
      variant="outline"
    >
      {cancelLabel}
    </Button>
  ) : null;

  const fieldsContent = (
    <>
      {aboveFields}

      <div className="grid gap-5">
        <div
          className={
            fixedKind ? "grid gap-5" : "grid gap-5 lg:grid-cols-[14rem_minmax(0,1fr)]"
          }
        >
          {fixedKind ? null : (
            <Field data-invalid={Boolean(state.fieldErrors?.kind) || undefined}>
              <FieldLabel htmlFor={`${idPrefix}-kind`}>Entry type</FieldLabel>
              <FieldContent>
                <Combobox
                  aria-invalid={Boolean(state.fieldErrors?.kind) || undefined}
                  disabled={isPending}
                  id={`${idPrefix}-kind`}
                  onValueChange={(value) =>
                    handleKindChange(value as "block" | "package" | "template")
                  }
                  options={quoteLibraryKindOptions}
                  placeholder="Choose an entry type"
                  searchPlaceholder="Search entry type"
                  value={kind}
                />
                <FieldError
                  errors={
                    state.fieldErrors?.kind?.[0]
                      ? [{ message: state.fieldErrors.kind[0] }]
                      : undefined
                  }
                />
              </FieldContent>
            </Field>
          )}
          <Field data-invalid={Boolean(state.fieldErrors?.name) || undefined}>
            <FieldLabel htmlFor={`${idPrefix}-name`}>Name</FieldLabel>
            <FieldContent>
              <Input
                id={`${idPrefix}-name`}
                maxLength={120}
                minLength={2}
                name="name"
                value={name}
                onChange={(event) => setName(event.currentTarget.value)}
                placeholder="Standard window vinyl install"
                required
                aria-invalid={Boolean(state.fieldErrors?.name) || undefined}
                disabled={isPending}
              />
              <FieldError
                errors={
                  state.fieldErrors?.name?.[0]
                    ? [{ message: state.fieldErrors.name[0] }]
                    : undefined
                }
              />
            </FieldContent>
          </Field>
        </div>
      </div>

      {kind === "template" ? (
        <QuoteLibraryTemplateFields
          idPrefix={idPrefix}
          isPending={isPending}
          onTemplateNotesChange={setTemplateNotes}
          onTemplateTermsChange={setTemplateTerms}
          onTemplateTitleChange={setTemplateTitle}
          onTemplateValidityDaysChange={setTemplateValidityDays}
          state={state}
          templateNotes={templateNotes}
          templateTerms={templateTerms}
          templateTitle={templateTitle}
          templateValidityDays={templateValidityDays}
        />
      ) : null}

      <QuoteLibraryEntryLineItems
        availableBlocks={availableBlocks}
        idPrefix={idPrefix}
        isPending={isPending}
        items={items}
        kind={kind}
        onAddItem={addItem}
        onAppendFromBlock={appendItemsFromBlock}
        onRemoveItem={removeItem}
        onUpdateItem={updateItem}
        visibleItems={visibleItems}
      />
    </>
  );

  if (layout === "dialog") {
    return (
      <>
        <input name="kind" type="hidden" value={kind} />
        <input name="description" type="hidden" value="" />
        <input
          name="items"
          type="hidden"
          value={JSON.stringify(serializedItems)}
        />

        <DialogBody className="flex flex-col gap-6">{fieldsContent}</DialogBody>

        <DialogFooter>
          {cancelButton}
          {submitButton}
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <input name="kind" type="hidden" value={kind} />
      <input name="description" type="hidden" value="" />
      <input name="items" type="hidden" value={JSON.stringify(serializedItems)} />

      {fieldsContent}

      <FormActions>
        {cancelButton}
        {submitButton}
      </FormActions>
    </>
  );
}
