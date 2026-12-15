"use client";

/** Shared types, sort catalogue, and small display pieces for the quote library manager. */

import {
  FileText,
  Layers,
  Package,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { QuoteLibraryDraft } from "@/features/importer/components/importer-quote-library-review";
import type {
  ImporterAnalyzeResult,
  ImporterCommitResult,
} from "@/features/importer/types";
import type {
  DashboardQuoteLibraryEntry,
  QuoteLibraryActionState,
  QuoteLibraryDeleteActionState,
  QuoteLibraryEntryKind,
} from "@/features/quotes/types";

export type QuoteLibraryManagerProps = {
  quoteLibrary: DashboardQuoteLibraryEntry[];
  quoteLibraryLimit: number | null;
  createAction: (
    state: QuoteLibraryActionState,
    formData: FormData,
  ) => Promise<QuoteLibraryActionState>;
  updateAction: (
    entryId: string,
    state: QuoteLibraryActionState,
    formData: FormData,
  ) => Promise<QuoteLibraryActionState>;
  deleteAction: (
    entryId: string,
    state: QuoteLibraryDeleteActionState,
    formData: FormData,
  ) => Promise<QuoteLibraryDeleteActionState>;
  importerEnabled: boolean;
  analyzeImportAction: (formData: FormData) => Promise<ImporterAnalyzeResult>;
  commitQuoteLibraryImportAction: (payload: {
    sourceName: string;
    entries: QuoteLibraryDraft[];
  }) => Promise<ImporterCommitResult>;
};

export type FilterTab = "all" | "block" | "package";
export type SortValue = "newest" | "name" | "total-desc" | "total-asc";

export type EditorState =
  | { mode: "create"; kind: QuoteLibraryEntryKind }
  | { mode: "edit"; entry: DashboardQuoteLibraryEntry }
  | null;

export const sortOptions = [
  { label: "Newest first", value: "newest" },
  { label: "Name A–Z", value: "name" },
  { label: "Price: high to low", value: "total-desc" },
  { label: "Price: low to high", value: "total-asc" },
];

export function QuoteLibraryEntryIcon({ kind }: { kind: QuoteLibraryEntryKind }) {
  const Icon = kind === "package" ? Package : kind === "template" ? FileText : Layers;
  return <Icon className="size-4 text-muted-foreground" />;
}

export function QuoteLibraryTypeBadge({ kind }: { kind: QuoteLibraryEntryKind }) {
  return (
    <Badge variant="outline" className="shrink-0">
      {kind === "template" ? "Template" : kind === "package" ? "Package" : "Block"}
    </Badge>
  );
}

export function QuoteLibrarySupportingText({ entry }: { entry: DashboardQuoteLibraryEntry }) {
  const preview =
    entry.kind !== "block" && entry.items.length > 0
      ? ` · ${entry.items
          .slice(0, 2)
          .map((i) => i.description)
          .join(", ")}${entry.items.length > 2 ? ` +${entry.items.length - 2}` : ""}`
      : "";
  return (
    <p className="table-supporting-text">
      {entry.itemCount} {entry.itemCount === 1 ? "item" : "items"}
      {preview}
    </p>
  );
}

