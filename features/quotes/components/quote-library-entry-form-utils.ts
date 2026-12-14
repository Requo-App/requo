"use client";

import type { ReactNode } from "react";

import type {
  QuoteEditorLineItemValue,
  QuoteLibraryActionState,
  QuoteLibraryEditorValues,
  QuoteLibraryEntryKind,
} from "@/features/quotes/types";
import { getQuoteLibraryEntryKindLabel } from "@/features/quotes/utils";

/** Shared types and constants for the quote library entry form. */

export type QuoteLibraryBlockReference = {
  id: string;
  name: string;
  currency: string;
  totalInCents: number;
  items: ReadonlyArray<{
    id: string;
    description: string;
    quantity: number;
    unitPriceInCents: number;
  }>;
};

export type QuoteLibraryEntryFormProps = {
  action: (
    state: QuoteLibraryActionState,
    formData: FormData,
  ) => Promise<QuoteLibraryActionState>;
  fixedKind?: QuoteLibraryEntryKind;
  initialValues?: QuoteLibraryEditorValues;
  submitLabel: string;
  submitPendingLabel: string;
  onSuccess?: () => void;
  onCancel?: () => void;
  cancelLabel?: string;
  idPrefix?: string;
  layout?: "inline" | "dialog";
  aboveFields?: ReactNode;
  availableBlocks?: ReadonlyArray<QuoteLibraryBlockReference>;
};

export const initialState: QuoteLibraryActionState = {};
export const LINE_ITEM_ENTER_DURATION_MS = 240;
export const LINE_ITEM_EXIT_DURATION_MS = 220;
export const SAVE_REFRESH_DELAY_MS = 180;
export const quoteLibraryKindOptions = [
  {
    label: getQuoteLibraryEntryKindLabel("block"),
    value: "block",
  },
  {
    label: getQuoteLibraryEntryKindLabel("package"),
    value: "package",
  },
  {
    label: getQuoteLibraryEntryKindLabel("template"),
    value: "template",
  },
];

export type EditorLineItem = QuoteEditorLineItemValue & {
  motionState?: "entering" | "exiting";
};
