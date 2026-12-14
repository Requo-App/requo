"use client";

/** Delete confirmation dialog for quote library entries. */

import {
  Trash2,
} from "lucide-react";

import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import type {
  DashboardQuoteLibraryEntry,
  QuoteLibraryDeleteActionState,
} from "@/features/quotes/types";
import type { OptimisticActionResult } from "@/hooks/use-optimistic-mutation";

export function DeleteConfirmDialog({
  deleteAction,
  entry,
  onClose,
  onOptimisticRemove,
}: {
  deleteAction: (
    entryId: string,
    state: QuoteLibraryDeleteActionState,
    formData: FormData,
  ) => Promise<QuoteLibraryDeleteActionState>;
  entry: DashboardQuoteLibraryEntry | null;
  onClose: () => void;
  onOptimisticRemove: (
    id: string,
    mutation?: () => Promise<OptimisticActionResult>,
  ) => void;
}) {
  if (!entry) return null;
  return (
    <DeleteConfirmDialogInner
      deleteAction={deleteAction}
      entry={entry}
      onClose={onClose}
      onOptimisticRemove={onOptimisticRemove}
    />
  );
}

function DeleteConfirmDialogInner({
  deleteAction,
  entry,
  onClose,
  onOptimisticRemove,
}: {
  deleteAction: (
    entryId: string,
    state: QuoteLibraryDeleteActionState,
    formData: FormData,
  ) => Promise<QuoteLibraryDeleteActionState>;
  entry: DashboardQuoteLibraryEntry;
  onClose: () => void;
  onOptimisticRemove: (
    id: string,
    mutation?: () => Promise<OptimisticActionResult>,
  ) => void;
}) {
  function handleDelete() {
    onClose();
    onOptimisticRemove(entry.id, async () => {
      const result = await deleteAction(entry.id, {}, new FormData());
      return {
        error: result.error,
        success: result.success ? "Deleted" : undefined,
      };
    });
  }

  const kindLabel = entry.kind === "package" ? "package" : entry.kind === "template" ? "template" : "block";

  return (
    <ConfirmationDialog
      open={Boolean(entry)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`Delete ${kindLabel}?`}
      description={
        <>
          This permanently removes &ldquo;{entry.name}&rdquo; from your
          quote library. Quotes already using this {kindLabel} are not
          affected.
        </>
      }
      confirmLabel="Delete"
      onConfirm={handleDelete}
      tone="destructive"
      icon={Trash2}
    />
  );
}

