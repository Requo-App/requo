"use client";

import { useEffect } from "react";

import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";

import { QuoteLibraryEntryFormFields } from "./quote-library-entry-fields";
import {
  initialState,
  SAVE_REFRESH_DELAY_MS,
  type QuoteLibraryEntryFormProps,
} from "./quote-library-entry-form-utils";

export type { QuoteLibraryBlockReference } from "./quote-library-entry-form-utils";

export function QuoteLibraryEntryForm({
  action,
  fixedKind,
  initialValues,
  submitLabel,
  submitPendingLabel,
  onSuccess,
  onCancel,
  cancelLabel = "Cancel",
  idPrefix = "quote-library-entry",
  layout = "inline",
  aboveFields,
  availableBlocks,
}: QuoteLibraryEntryFormProps) {
  const { scheduleRefresh } = useDeferredRefresh();
  const [state, formAction, isPending] = useActionStateWithSonner(
    action,
    initialState,
  );

  useEffect(() => {
    if (!state.success) {
      return;
    }

    onSuccess?.();

    const refreshDelay = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : SAVE_REFRESH_DELAY_MS;
    const timeoutId = window.setTimeout(() => {
      scheduleRefresh();
    }, refreshDelay);

    return () => window.clearTimeout(timeoutId);
  }, [onSuccess, scheduleRefresh, state.success]);

  return (
    <form
      action={formAction}
      className={layout === "dialog" ? "flex min-h-0 flex-1 flex-col" : "form-stack"}
    >
      <QuoteLibraryEntryFormFields
        key={initialValues ? idPrefix : state.success ?? "quote-library-create"}
        aboveFields={aboveFields}
        availableBlocks={availableBlocks}
        cancelLabel={cancelLabel}
        fixedKind={fixedKind}
        idPrefix={idPrefix}
        initialValues={initialValues}
        isPending={isPending}
        layout={layout}
        onCancel={onCancel}
        state={state}
        submitLabel={submitLabel}
        submitPendingLabel={submitPendingLabel}
      />
    </form>
  );
}
