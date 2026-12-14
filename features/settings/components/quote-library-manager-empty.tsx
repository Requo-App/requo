"use client";

import { FileUp, Layers, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DashboardEmptyState } from "@/components/shared/dashboard-layout";
import { ImporterDialog } from "@/features/importer/components/importer-dialog";
import type { QuoteLibraryBlockReference } from "@/features/quotes/components/quote-library-entry-form";
import type { QuoteLibraryEntryKind } from "@/features/quotes/types";

import { EditorOverlay } from "./quote-library-manager-editor";
import type { EditorState } from "./quote-library-manager-shared";

/** First-run empty state: focused creation CTAs, no list chrome. */
export function QuoteLibraryEmptyState({
  isAtLimit,
  importerEnabled,
  openCreate,
  setImporterOpen,
  editorState,
  availableBlocks,
  createAction,
  updateAction,
  closeEditor,
  importerOpen,
  analyzeImportAction,
  commitQuoteLibraryImportAction,
}: {
  isAtLimit: boolean;
  importerEnabled: boolean;
  openCreate: (kind: QuoteLibraryEntryKind) => void;
  setImporterOpen: (open: boolean) => void;
  editorState: EditorState;
  availableBlocks: QuoteLibraryBlockReference[];
  createAction: Parameters<typeof EditorOverlay>[0]["createAction"];
  updateAction: Parameters<typeof EditorOverlay>[0]["updateAction"];
  closeEditor: () => void;
  importerOpen: boolean;
  analyzeImportAction: Parameters<typeof ImporterDialog>[0]["analyzeAction"];
  commitQuoteLibraryImportAction: Parameters<
    typeof ImporterDialog
  >[0]["commitQuoteLibraryAction"];
}) {
  return (
      <div className="flex flex-col gap-4">
        <DashboardEmptyState
          description="Create reusable blocks and packages to drop into quotes with one click."
          icon={Layers}
          title="Nothing saved yet"
          variant="section"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                disabled={isAtLimit}
                onClick={() => openCreate("block")}
                size="sm"
                type="button"
              >
                <Plus data-icon="inline-start" />
                New block
              </Button>
              <Button
                disabled={isAtLimit}
                onClick={() => openCreate("package")}
                size="sm"
                type="button"
                variant="outline"
              >
                <Plus data-icon="inline-start" />
                New package
              </Button>
              {importerEnabled ? (
                <Button
                  disabled={isAtLimit}
                  onClick={() => setImporterOpen(true)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  <FileUp data-icon="inline-start" />
                  Import from file
                </Button>
              ) : null}
            </div>
          }
        />

        <EditorOverlay
          editorState={editorState}
          availableBlocks={availableBlocks}
          createAction={createAction}
          updateAction={updateAction}
          onClose={closeEditor}
        />

        {importerEnabled ? (
          <ImporterDialog
            analyzeAction={analyzeImportAction}
            commitQuoteLibraryAction={commitQuoteLibraryImportAction}
            onOpenChange={setImporterOpen}
            open={importerOpen}
          />
        ) : null}
      </div>
  );
}
