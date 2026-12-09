"use client";

/** Quote library table and mobile rows with per-entry actions. */

import {
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  TableCell,
  TableRow,
} from "@/components/ui/table";
import {
  formatQuoteMoney,
} from "@/features/quotes/utils";
import type {
  DashboardQuoteLibraryEntry,
} from "@/features/quotes/types";
import { type MotionState } from "@/hooks/use-animated-list";

import {
  QuoteLibraryEntryIcon,
  QuoteLibrarySupportingText,
  QuoteLibraryTypeBadge,
} from "./quote-library-manager-shared";
function QuoteLibraryRowActions({
  entryName,
  onDelete,
  onEdit,
}: {
  entryName: string;
  onDelete: () => void;
  onEdit: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={`Actions for ${entryName}`}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2 />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function QuoteLibraryTableRow({
  entry,
  motionState,
  itemRef,
  onDelete,
  onEdit,
}: {
  entry: DashboardQuoteLibraryEntry;
  motionState?: MotionState;
  itemRef?: (node: HTMLElement | null) => void;
  onDelete: () => void;
  onEdit: () => void;
}) {
  return (
    <TableRow ref={itemRef} className="motion-list-item group/row" data-motion-state={motionState}>
      <TableCell>
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-muted/60 p-2">
            <QuoteLibraryEntryIcon kind={entry.kind} />
          </div>
          <div className="table-meta-stack min-w-0">
            <button
              type="button"
              onClick={onEdit}
              className="table-emphasis cursor-pointer text-left transition-colors hover:text-primary-ink"
            >
              {entry.name}
            </button>
            <QuoteLibrarySupportingText entry={entry} />
          </div>
        </div>
      </TableCell>
      <TableCell>
        <QuoteLibraryTypeBadge kind={entry.kind} />
      </TableCell>
      <TableCell className="tabular-nums text-muted-foreground">
        {entry.itemCount}
      </TableCell>
      <TableCell className="text-right text-sm font-semibold tabular-nums text-foreground">
        {formatQuoteMoney(entry.totalInCents, entry.currency)}
      </TableCell>
      <TableCell>
        <QuoteLibraryRowActions
          entryName={entry.name}
          onDelete={onDelete}
          onEdit={onEdit}
        />
      </TableCell>
    </TableRow>
  );
}

export function QuoteLibraryMobileRow({
  entry,
  motionState,
  itemRef,
  onDelete,
  onEdit,
}: {
  entry: DashboardQuoteLibraryEntry;
  motionState?: MotionState;
  itemRef?: (node: HTMLElement | null) => void;
  onDelete: () => void;
  onEdit: () => void;
}) {
  return (
    <div
      ref={itemRef}
      className="motion-list-item group flex items-start gap-3 px-4 py-3.5"
      data-motion-state={motionState}
    >
      <div className="mt-0.5 rounded-lg bg-muted/60 p-2">
        <QuoteLibraryEntryIcon kind={entry.kind} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="truncate text-left text-sm font-medium text-foreground"
          >
            {entry.name}
          </button>
          <QuoteLibraryTypeBadge kind={entry.kind} />
        </div>
        <QuoteLibrarySupportingText entry={entry} />
        <p className="text-sm font-semibold tabular-nums text-foreground">
          {formatQuoteMoney(entry.totalInCents, entry.currency)}
        </p>
      </div>

      <QuoteLibraryRowActions
        entryName={entry.name}
        onDelete={onDelete}
        onEdit={onEdit}
      />
    </div>
  );
}
