"use client";

import { FileUp, Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import {
  MobileHeaderSlot,
  mobileNavbarIconButtonClassName,
} from "@/components/shell/mobile-header-slot";
import { DashboardActionsRow } from "@/components/shared/dashboard-layout";
import { Field, FieldContent, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { sortOptions, type FilterTab, type SortValue } from "./quote-library-manager-shared";
import type { QuoteLibraryEntryKind } from "@/features/quotes/types";

/** Usage hint + creation actions row above the results card. */
export function QuoteLibraryActionsRow({
  usageLabel,
  importerEnabled,
  isAtLimit,
  openCreate,
  onOpenImporter,
}: {
  usageLabel: string;
  importerEnabled: boolean;
  isAtLimit: boolean;
  openCreate: (kind: QuoteLibraryEntryKind) => void;
  onOpenImporter: () => void;
}) {
  return (
      <div className="flex items-center justify-between gap-3">
        <p className="truncate text-xs text-muted-foreground">{usageLabel}</p>
        <MobileHeaderSlot desktopClassName="flex flex-wrap justify-end gap-2">
          {importerEnabled ? (
            <Button
              aria-label="Import from file"
              title="Import from file"
              disabled={isAtLimit}
              onClick={onOpenImporter}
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
  );
}

/** Results-card toolbar: search, sort, clear filters, kind tabs, count. */
export function QuoteLibraryToolbar({
  query,
  onQueryChange,
  sort,
  onSortChange,
  filter,
  onFilterChange,
  canClear,
  onClearFilters,
  totalCount,
  blockCount,
  packageCount,
  resultLabel,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  sort: SortValue;
  onSortChange: (value: SortValue) => void;
  filter: FilterTab;
  onFilterChange: (value: FilterTab) => void;
  canClear: boolean;
  onClearFilters: () => void;
  totalCount: number;
  blockCount: number;
  packageCount: number;
  resultLabel: string;
}) {
  return (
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
                  onChange={(event) => onQueryChange(event.currentTarget.value)}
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
                  onValueChange={(value) => onSortChange(value as SortValue)}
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
                onClick={onClearFilters}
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
                onClick={onClearFilters}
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
            onValueChange={(value) => onFilterChange(value as FilterTab)}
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
  );
}
