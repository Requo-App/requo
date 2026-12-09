"use client";

import { useMemo, useState } from "react";
import {
  FileUp,
  Layers,
  Package,
  Plus,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { MobileHeaderSlot, mobileNavbarIconButtonClassName } from "@/components/shell/mobile-header-slot";
import { Field, FieldContent, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DashboardActionsRow, DashboardEmptyState } from "@/components/shared/dashboard-layout";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ImporterDialog } from "@/features/importer/components/importer-dialog";
import {
  type QuoteLibraryBlockReference,
} from "@/features/quotes/components/quote-library-entry-form";
import type {
  DashboardQuoteLibraryEntry,
  QuoteLibraryEntryKind,
} from "@/features/quotes/types";
import { useAnimatedList } from "@/hooks/use-animated-list";

import { QuoteLibraryTableRow, QuoteLibraryMobileRow } from "./quote-library-manager-row";
import { EditorOverlay } from "./quote-library-manager-editor";
import { DeleteConfirmDialog } from "./quote-library-manager-delete-dialog";
import {
  sortOptions,
  type EditorState,
  type FilterTab,
  type QuoteLibraryManagerProps,
  type SortValue,
} from "./quote-library-manager-shared";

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

  return (
    <div className="flex flex-col gap-4">
      {/* Actions row: usage hint + creation actions */}
      <div className="flex items-center justify-between gap-3">
        <p className="truncate text-xs text-muted-foreground">{usageLabel}</p>
        <MobileHeaderSlot desktopClassName="flex flex-wrap justify-end gap-2">
          {importerEnabled ? (
            <Button
              aria-label="Import from file"
              title="Import from file"
              disabled={isAtLimit}
              onClick={() => setImporterOpen(true)}
              size="sm"
              className={mobileNavbarIconButtonClassName}
              type="button"
              variant="outline"
            >
              <FileUp data-icon="inline-start" />
              <span className="hidden lg:inline">Import from file</span>
            </Button>
          ) : null}
          <Button
            aria-label="New block"
            title="New block"
            disabled={isAtLimit}
            onClick={() => openCreate("block")}
            size="sm"
            className={mobileNavbarIconButtonClassName}
            type="button"
            variant="outline"
          >
            <Plus data-icon="inline-start" />
            <span className="hidden lg:inline">New block</span>
          </Button>
          <Button
            aria-label="New package"
            title="New package"
            disabled={isAtLimit}
            onClick={() => openCreate("package")}
            size="sm"
            className={mobileNavbarIconButtonClassName}
            type="button"
          >
            <Plus data-icon="inline-start" />
            <span className="hidden lg:inline">New package</span>
          </Button>
        </MobileHeaderSlot>
      </div>

      {/* Results card: toolbar strip + table + mobile list as one object */}
      <div className="dashboard-table-shell" data-list-card>
        <div className="data-list-toolbar-strip">
          <div className="data-list-toolbar-grid">
            <Field className="min-w-0 flex-1">
              <FieldLabel className="sr-only" htmlFor="quote-library-search">
                Search quote library
              </FieldLabel>
              <FieldContent>
                <Input
                  id="quote-library-search"
                  value={query}
                  onChange={(event) => setQuery(event.currentTarget.value)}
                  placeholder="Search name or description"
                  aria-label="Search quote library"
                  autoComplete="off"
                />
              </FieldContent>
            </Field>
            <Field className="min-w-0 sm:max-w-44">
              <FieldLabel className="sr-only" htmlFor="quote-library-sort">
                Sort quote library
              </FieldLabel>
              <FieldContent>
                <Combobox
                  id="quote-library-sort"
                  value={sort}
                  onValueChange={(value) => setSort(value as SortValue)}
                  options={sortOptions}
                  placeholder="Sort by"
                  searchPlaceholder="Search sorting"
                />
              </FieldContent>
            </Field>
            <DashboardActionsRow className="data-list-toolbar-actions">
              <Button
                aria-label="Clear filters"
                className="size-9 shrink-0 px-0 sm:hidden"
                disabled={!canClear}
                onClick={clearFilters}
                size="icon"
                title="Clear filters"
                type="button"
                variant="ghost"
              >
                <X />
              </Button>
              <Button
                className="hidden shrink-0 sm:inline-flex"
                size="sm"
                disabled={!canClear}
                onClick={clearFilters}
                type="button"
                variant="ghost"
              >
                <X data-icon="inline-start" />
                Clear
              </Button>
            </DashboardActionsRow>
          </div>

          <Tabs
            value={filter}
            onValueChange={(value) => setFilter(value as FilterTab)}
          >
            <TabsList>
              <TabsTrigger value="all">
                All <span className="ml-1.5 text-muted-foreground">{totalCount}</span>
              </TabsTrigger>
              <TabsTrigger value="block">
                Blocks <span className="ml-1.5 text-muted-foreground">{blockCount}</span>
              </TabsTrigger>
              <TabsTrigger value="package">
                Packages <span className="ml-1.5 text-muted-foreground">{packageCount}</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <p className="data-list-toolbar-count">{resultLabel}</p>
        </div>

        {filtered.length > 0 ? (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto no-scrollbar sm:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Entry</TableHead>
                    <TableHead className="w-[7rem]">Type</TableHead>
                    <TableHead className="w-[6rem]">Items</TableHead>
                    <TableHead className="w-[8rem] text-right">Total</TableHead>
                    <TableHead className="w-[60px]" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {animatedFiltered.map((entry) => (
                    <QuoteLibraryTableRow
                      entry={entry}
                      key={entry.id}
                      motionState={getMotionState(entry.id)}
                      itemRef={getItemRef(entry.id)}
                      onDelete={() => setDeleteTarget(entry)}
                      onEdit={() => openEdit(entry)}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile stacked rows */}
            <div className="divide-y divide-border/60 sm:hidden">
              {animatedFiltered.map((entry) => (
                <QuoteLibraryMobileRow
                  entry={entry}
                  key={entry.id}
                  motionState={getMotionState(entry.id)}
                  itemRef={getItemRef(entry.id)}
                  onDelete={() => setDeleteTarget(entry)}
                  onEdit={() => openEdit(entry)}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="p-4">
            <DashboardEmptyState
              description={
                query.trim()
                  ? "Try another search or clear the filters."
                  : filter === "package"
                    ? "Create your first package to bundle offerings together."
                    : "Create your first quote library entry to speed up quoting."
              }
              icon={filter === "package" ? Package : Layers}
              title={
                query.trim()
                  ? "No entries match"
                  : filter === "package"
                    ? "No packages yet"
                    : "No blocks yet"
              }
              variant="list"
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  {query.trim() ? null : (
                    <Button
                      disabled={isAtLimit}
                      onClick={() =>
                        openCreate(filter === "package" ? "package" : "block")
                      }
                      size="sm"
                      type="button"
                    >
                      <Plus data-icon="inline-start" />
                      New
                    </Button>
                  )}
                  <Button
                    disabled={!canClear}
                    onClick={clearFilters}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <X data-icon="inline-start" />
                    Clear filters
                  </Button>
                </div>
              }
            />
          </div>
        )}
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
