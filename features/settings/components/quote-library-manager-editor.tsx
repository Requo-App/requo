"use client";

/** Quote library entry editor overlay (create/edit form host). */

import {
  FileText,
  Layers,
  Package,
} from "lucide-react";

import {
  ResponsiveOverlay,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from "@/components/ui/responsive-overlay";
import {
  QuoteLibraryEntryForm,
  type QuoteLibraryBlockReference,
} from "@/features/quotes/components/quote-library-entry-form";
import {
  centsToMoneyInput,
} from "@/features/quotes/utils";
import type {
  QuoteLibraryActionState,
} from "@/features/quotes/types";

import type { EditorState } from "./quote-library-manager-shared";
export function EditorOverlay({
  editorState,
  availableBlocks,
  createAction,
  updateAction,
  onClose,
}: {
  editorState: EditorState;
  availableBlocks: QuoteLibraryBlockReference[];
  createAction: (
    state: QuoteLibraryActionState,
    formData: FormData,
  ) => Promise<QuoteLibraryActionState>;
  updateAction: (
    entryId: string,
    state: QuoteLibraryActionState,
    formData: FormData,
  ) => Promise<QuoteLibraryActionState>;
  onClose: () => void;
}) {
  return (
    <ResponsiveOverlay
      open={editorState !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <ResponsiveOverlayContent className="sm:max-w-2xl">
        {editorState ? (
          <>
            <ResponsiveOverlayHeader>
              <div className="flex items-start gap-3">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
                  {(editorState.mode === "create"
                    ? editorState.kind
                    : editorState.entry.kind) === "package" ? (
                    <Package className="size-5 text-muted-foreground" />
                  ) : (editorState.mode === "create"
                    ? editorState.kind
                    : editorState.entry.kind) === "template" ? (
                    <FileText className="size-5 text-muted-foreground" />
                  ) : (
                    <Layers className="size-5 text-muted-foreground" />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <ResponsiveOverlayTitle>
                    {editorState.mode === "create" ? (
                      editorState.kind === "package" ? (
                        "Create package"
                      ) : editorState.kind === "template" ? (
                        "Create quote template"
                      ) : (
                        "Create quote library entry"
                      )
                    ) : editorState.entry.kind === "package" ? (
                      "Edit package"
                    ) : editorState.entry.kind === "template" ? (
                      "Edit quote template"
                    ) : (
                      "Edit quote library entry"
                    )}
                  </ResponsiveOverlayTitle>
                  <ResponsiveOverlayDescription>
                    {editorState.mode === "create" &&
                    editorState.kind === "package"
                      ? "Bundle line items into a reusable package. Add them manually or import from saved blocks."
                      : editorState.mode === "create" &&
                          editorState.kind === "template"
                        ? "A full quote blueprint that pre-fills title, notes, terms, validity, and line items."
                        : editorState.mode === "create"
                          ? "A reusable line item you can drop into any quote with one click."
                          : "Update the details and line items."}
                  </ResponsiveOverlayDescription>
                </div>
              </div>
            </ResponsiveOverlayHeader>

            <div
              className="contents"
              key={
                editorState.mode === "create"
                  ? `create-${editorState.kind}`
                  : `edit-${editorState.entry.id}`
              }
            >
              <QuoteLibraryEntryForm
                action={
                  editorState.mode === "create"
                    ? createAction
                    : updateAction.bind(null, editorState.entry.id)
                }
                availableBlocks={
                  editorState.mode === "create" &&
                  editorState.kind === "package"
                    ? availableBlocks
                    : undefined
                }
                fixedKind={
                  editorState.mode === "create"
                    ? editorState.kind
                    : editorState.entry.kind
                }
                idPrefix={
                  editorState.mode === "create"
                    ? `quote-library-create-${editorState.kind}`
                    : `quote-library-edit-${editorState.entry.id}`
                }
                initialValues={
                  editorState.mode === "edit"
                    ? {
                        kind: editorState.entry.kind,
                        name: editorState.entry.name,
                        description: editorState.entry.description ?? "",
                        title: editorState.entry.title ?? "",
                        notes: editorState.entry.notes ?? "",
                        terms: editorState.entry.terms ?? "",
                        validityDays: editorState.entry.validityDays != null
                          ? String(editorState.entry.validityDays)
                          : "14",
                        items: editorState.entry.items.map((item) => ({
                          id: item.id,
                          description: item.description,
                          quantity: String(item.quantity),
                          unitPrice: centsToMoneyInput(item.unitPriceInCents),
                        })),
                      }
                    : undefined
                }
                layout="dialog"
                onCancel={onClose}
                onSuccess={onClose}
                submitLabel={
                  editorState.mode === "create" ? "Create" : "Save changes"
                }
                submitPendingLabel="Saving..."
              />
            </div>
          </>
        ) : null}
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  );
}
