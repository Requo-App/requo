"use client";

import { Layers, Package, Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DashboardEmptyState } from "@/components/shared/dashboard-layout";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DashboardQuoteLibraryEntry, QuoteLibraryEntryKind } from "@/features/quotes/types";
import type { MotionState, ItemRefCallback } from "@/hooks/use-animated-list";

import { QuoteLibraryMobileRow, QuoteLibraryTableRow } from "./quote-library-manager-row";
import type { FilterTab } from "./quote-library-manager-shared";

/** Results list: desktop table, mobile rows, or no-results empty state. */
export function QuoteLibraryList({
  hasResults,
  animatedFiltered,
  getMotionState,
  getItemRef,
  onDeleteEntry,
  onEditEntry,
  query,
  filter,
  isAtLimit,
  onCreate,
  canClear,
  onClearFilters,
}: {
  hasResults: boolean;
  animatedFiltered: DashboardQuoteLibraryEntry[];
  getMotionState: (id: string) => MotionState;
  getItemRef: ItemRefCallback;
  onDeleteEntry: (entry: DashboardQuoteLibraryEntry) => void;
  onEditEntry: (entry: DashboardQuoteLibraryEntry) => void;
  query: string;
  filter: FilterTab;
  isAtLimit: boolean;
  onCreate: (kind: QuoteLibraryEntryKind) => void;
  canClear: boolean;
  onClearFilters: () => void;
}) {
  if (!hasResults) {
    return (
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
                        onCreate(filter === "package" ? "package" : "block")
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
                    onClick={onClearFilters}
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
    );
  }

  return (
    <>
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
                      onDelete={() => onDeleteEntry(entry)}
                      onEdit={() => onEditEntry(entry)}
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
                  onDelete={() => onDeleteEntry(entry)}
                  onEdit={() => onEditEntry(entry)}
                />
              ))}
            </div>
          </>
    </>
  );
}
