"use client";

import { useMemo, useState } from "react";

import { ImporterDialog } from "@/features/importer/components/importer-dialog";
import {
  type QuoteLibraryBlockReference,
} from "@/features/quotes/components/quote-library-entry-form";
import type {
  DashboardQuoteLibraryEntry,
  QuoteLibraryEntryKind,
} from "@/features/quotes/types";
import { useAnimatedList } from "@/hooks/use-animated-list";

import { EditorOverlay } from "./quote-library-manager-editor";
import { DeleteConfirmDialog } from "./quote-library-manager-delete-dialog";
import {
  type EditorState,
  type FilterTab,
  type QuoteLibraryManagerProps,
  type SortValue,
} from "./quote-library-manager-shared";

import { QuoteLibraryEmptyState } from "./quote-library-manager-empty";
import {
  QuoteLibraryActionsRow,
  QuoteLibraryToolbar,
} from "./quote-library-manager-toolbar";
import { QuoteLibraryList } from "./quote-library-manager-list";

export function QuoteLibraryManager({
  quoteLibrary,
  quoteLibraryLimit,
  createAction,
  updateAction,
  deleteAction,
  importerEnabled,
  analyzeImportAction,
  commitQuoteLibraryImportAction,
}: QuoteLibraryManagerProps) {
  const [filter, setFilter] = useState<FilterTab>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortValue>("newest");
  const [editorState, setEditorState] = useState<EditorState>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<DashboardQuoteLibraryEntry | null>(null);
  const [importerOpen, setImporterOpen] = useState(false);
  const totalCount = quoteLibrary.length;
  const isAtLimit = quoteLibraryLimit !== null && totalCount >= quoteLibraryLimit;

  const blockCount = quoteLibrary.filter((e) => e.kind === "block").length;
  const packageCount = quoteLibrary.filter((e) => e.kind === "package").length;
  const availableBlocks = useMemo<QuoteLibraryBlockReference[]>(
    () =>
      quoteLibrary
        .filter((entry) => entry.kind === "block")
        .map((entry) => ({
          id: entry.id,
          name: entry.name,
          currency: entry.currency,
          totalInCents: entry.totalInCents,
          items: entry.items.map((item) => ({
            id: item.id,
            description: item.description,
            quantity: item.quantity,
            unitPriceInCents: item.unitPriceInCents,
          })),
        })),
    [quoteLibrary],
  );

  const filtered = useMemo(() => {
    const trimmedQuery = query.trim().toLowerCase();
    const matches =
      filter === "all"
        ? quoteLibrary
        : quoteLibrary.filter((e) => e.kind === filter);
    const searched = trimmedQuery
      ? matches.filter((entry) =>
          [
            entry.name,
            entry.description ?? "",
            ...entry.items.map((item) => item.description),
          ]
            .join(" ")
            .toLowerCase()
            .includes(trimmedQuery),
        )
      : matches;
    return [...searched].sort((a, b) => {
      switch (sort) {
        case "name":
          return a.name.localeCompare(b.name);
        case "total-desc":
          return b.totalInCents - a.totalInCents;
        case "total-asc":
          return a.totalInCents - b.totalInCents;
        case "newest":
        default:
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
      }
    });
  }, [quoteLibrary, filter, query, sort]);

  const { items: animatedFiltered, getMotionState, getItemRef, removeItem } = useAnimatedList(filtered);

  function openCreate(kind: QuoteLibraryEntryKind) {
    setEditorState({ mode: "create", kind });
  }

  function openEdit(entry: DashboardQuoteLibraryEntry) {
    setEditorState({ mode: "edit", entry });
  }

  function closeEditor() {
    setEditorState(null);
  }

  function clearFilters() {
    setQuery("");
    setFilter("all");
    setSort("newest");
  }

  const canClear =
    query.trim() !== "" || filter !== "all" || sort !== "newest";
  const resultLabel = `${filtered.length} of ${totalCount} ${totalCount === 1 ? "entry" : "entries"}`;
  const usageLabel =
    quoteLibraryLimit === null
      ? `${totalCount} ${totalCount === 1 ? "entry" : "entries"}`
      : `${totalCount} of ${quoteLibraryLimit} entries used${isAtLimit ? " — limit reached" : ""}`;

  // First-run empty state: focused creation CTAs, no list chrome.
  if (totalCount === 0) {
    return (
      <QuoteLibraryEmptyState
        analyzeImportAction={analyzeImportAction}
        availableBlocks={availableBlocks}
        closeEditor={closeEditor}
        commitQuoteLibraryImportAction={commitQuoteLibraryImportAction}
        createAction={createAction}
        editorState={editorState}
        importerEnabled={importerEnabled}
        importerOpen={importerOpen}
        isAtLimit={isAtLimit}
        openCreate={openCreate}
        setImporterOpen={setImporterOpen}
        updateAction={updateAction}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <QuoteLibraryActionsRow
        importerEnabled={importerEnabled}
        isAtLimit={isAtLimit}
        onOpenImporter={() => setImporterOpen(true)}
        openCreate={openCreate}
        usageLabel={usageLabel}
      />

      {/* Results card: toolbar strip + table + mobile list as one object */}
      <div className="dashboard-table-shell" data-list-card>
        <QuoteLibraryToolbar
          blockCount={blockCount}
          canClear={canClear}
          filter={filter}
          onClearFilters={clearFilters}
          onFilterChange={setFilter}
          onQueryChange={setQuery}
          onSortChange={setSort}
          packageCount={packageCount}
          query={query}
          resultLabel={resultLabel}
          sort={sort}
          totalCount={totalCount}
        />

        <QuoteLibraryList
          animatedFiltered={animatedFiltered}
          canClear={canClear}
          filter={filter}
          getItemRef={getItemRef}
          getMotionState={getMotionState}
          hasResults={filtered.length > 0}
          isAtLimit={isAtLimit}
          onClearFilters={clearFilters}
          onCreate={openCreate}
          onDeleteEntry={setDeleteTarget}
          onEditEntry={openEdit}
          query={query}
        />
      </div>

      {/* Editor dialog */}
      <EditorOverlay
        editorState={editorState}
        availableBlocks={availableBlocks}
        createAction={createAction}
        updateAction={updateAction}
        onClose={closeEditor}
      />

      {/* Delete confirmation */}
      <DeleteConfirmDialog
        deleteAction={deleteAction}
        entry={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onOptimisticRemove={removeItem}
      />

      {/* File importer */}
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
