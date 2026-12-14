"use client";

/** Delete confirmation dialog for knowledge entries and files. */

import {
  Trash2,
} from "lucide-react";

import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import type { OptimisticActionResult } from "@/hooks/use-optimistic-mutation";

import type {
  KnowledgeEntryDeleteAction,
  KnowledgeFileDeleteAction,
  UnifiedKnowledgeEntry,
} from "./knowledge-manager-shared";
/*  Delete Confirmation Dialog                                                */
/* -------------------------------------------------------------------------- */

export function DeleteConfirmDialog({
  deleteEntryAction,
  deleteFileAction,
  entry,
  onChanged,
  onClose,
  onOptimisticRemove,
}: {
  deleteEntryAction: KnowledgeEntryDeleteAction;
  deleteFileAction: KnowledgeFileDeleteAction;
  entry: UnifiedKnowledgeEntry | null;
  /** Called after a mutation so the tab reloads its data. */
  onChanged: () => void;
  onClose: () => void;
  onOptimisticRemove: (
    id: string,
    mutation?: () => Promise<OptimisticActionResult>,
  ) => void;
}) {
  if (!entry) return null;

  const isManualEntry = entry.kind === "entry";
  const itemTypeLabel = isManualEntry ? "knowledge entry" : "knowledge file";

  function handleDelete() {
    if (!entry) return;
    const target = entry;
    onClose();

    onOptimisticRemove(target.id, async () => {
      try {
        if (target.kind === "entry") {
          const result = await deleteEntryAction(target.data.id);
          return {
            error: result.error,
            success: result.success,
          };
        } else {
          const result = await deleteFileAction(target.data.id);
          return {
            error: result.error,
            success: result.success ? "File deleted" : undefined,
          };
        }
      } finally {
        onChanged();
      }
    });
  }

  return (
    <ConfirmationDialog
      open={Boolean(entry)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`Delete ${itemTypeLabel}?`}
      description={
        <>
          This permanently removes &ldquo;{entry.title}&rdquo; from your
          knowledge base. AI won&apos;t reference it in future drafts.
        </>
      }
      confirmLabel="Delete"
      onConfirm={handleDelete}
      tone="destructive"
      icon={Trash2}
    />
  );
}

