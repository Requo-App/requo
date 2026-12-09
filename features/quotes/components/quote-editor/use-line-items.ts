"use client";

import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";

import { toast } from "@/components/shared/notify";
import type { DashboardQuoteLibraryEntry } from "@/features/quotes/types";
import {
  createQuoteEditorLineItemFromLibraryItem,
  isQuoteEditorLineItemBlank,
  parseCurrencyInputToCents,
} from "@/features/quotes/utils";
import { saveQuoteLineItemToPricingLibrary } from "@/features/quotes/quote-library-actions";

import type { EditorLineItem } from "./types";
import { LINE_ITEM_ENTER_DURATION_MS, getVisibleEditorItems } from "./utils";

/** Line-item operations for the quote editor: enter/exit timers, patching with
 * AI-provenance downgrade, removal, pricing-library save/insert. */
export function useQuoteEditorLineItems({
  currency,
  items,
  prefersReducedMotion,
  scheduleRefresh,
  setIsLibraryOpen,
  setItems,
}: {
  currency: string;
  items: EditorLineItem[];
  prefersReducedMotion: boolean;
  scheduleRefresh: () => void;
  setIsLibraryOpen: Dispatch<SetStateAction<boolean>>;
  setItems: Dispatch<SetStateAction<EditorLineItem[]>>;
}) {
  const lineItemTimersRef = useRef<Map<string, number>>(new Map());
  const visibleItems = getVisibleEditorItems(items);

  useEffect(() => {
    const lineItemTimers = lineItemTimersRef.current;

    return () => {
      for (const timeoutId of lineItemTimers.values()) {
        window.clearTimeout(timeoutId);
      }

      lineItemTimers.clear();
    };
  }, []);

  function clearLineItemTimers() {
    const lineItemTimers = lineItemTimersRef.current;

    for (const timeoutId of lineItemTimers.values()) {
      window.clearTimeout(timeoutId);
    }

    lineItemTimers.clear();
  }

  function scheduleLineItemTimeout(
    itemId: string,
    callback: () => void,
    duration: number,
  ) {
    const lineItemTimers = lineItemTimersRef.current;
    const existingTimer = lineItemTimers.get(itemId);

    if (existingTimer) {
      window.clearTimeout(existingTimer);
    }

    const timeoutId = window.setTimeout(() => {
      callback();
      lineItemTimers.delete(itemId);
    }, prefersReducedMotion ? 0 : duration);

    lineItemTimers.set(itemId, timeoutId);
  }

  function scheduleItemEnter(itemId: string) {
    scheduleLineItemTimeout(
      itemId,
      () => {
        // No-op: previously cleared animation motionState.
        // Kept to preserve timer cleanup on unmount.
      },
      LINE_ITEM_ENTER_DURATION_MS,
    );
  }

  function updateItem(
    itemId: string,
    patch: Partial<EditorLineItem>,
  ) {
    setItems((currentItems) =>
      currentItems.map((item) => {
        if (item.id !== itemId) {
          return item;
        }

        const nextItem: EditorLineItem = { ...item, ...patch };

        // If the owner edits a generated line item (description or price),
        // the AI provenance is no longer valid: downgrade to owner_set and
        // clear stale library references so the server never re-attributes
        // the price to a source the owner changed.
        if (nextItem.aiReview && (patch.description !== undefined || patch.unitPrice !== undefined)) {
          const needsReview =
            nextItem.aiReview.reviewStatus === "needs_review" ||
            nextItem.aiReview.reviewStatus === "no_pricing_found";
          const priceCents = parseCurrencyInputToCents(nextItem.unitPrice);

          if (patch.unitPrice !== undefined && needsReview && priceCents > 0) {
            nextItem.aiReview = {
              ...nextItem.aiReview,
              reviewStatus: "matched",
              pricingSource: "owner_brief",
              pricingSourceLabel: "Owner-set price",
            };
          }

          nextItem.aiProductStatus = "owner_set";
          nextItem.aiProductLibraryEntryId = null;
          nextItem.aiProductLibraryItemId = null;
          nextItem.aiEvidence = null;
        }

        return nextItem;
      }),
    );
  }

  function removeItem(itemId: string) {
    if (visibleItems.length === 1) {
      return;
    }

    setItems((currentItems) =>
      currentItems.filter((item) => item.id !== itemId),
    );
  }

  async function saveLineItemToPricing(itemId: string) {
    const item = items.find((row) => row.id === itemId);

    if (!item) {
      return;
    }

    const description = item.description.trim();
    const quantity = Number.parseInt(item.quantity.trim(), 10);
    const unitPriceInCents = parseCurrencyInputToCents(item.unitPrice);

    const result = await saveQuoteLineItemToPricingLibrary({
      description,
      quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
      unitPriceInCents,
    });

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    updateItem(itemId, {
      aiReview: {
        name: result.entryName,
        pricingSource: "pricing_library_block",
        pricingSourceLabel: "Pricing library",
        confidence: "high",
        reviewStatus: "matched",
        reason: "Saved to your pricing library for future quotes.",
      },
    });
    toast.success(`Saved "${result.entryName}" to pricing.`);
    scheduleRefresh();
  }

  function insertPricingEntry(entry: DashboardQuoteLibraryEntry) {
    if (entry.currency !== currency) {
      return;
    }

    const copiedItems = entry.items.map((item) => ({
      ...createQuoteEditorLineItemFromLibraryItem(item),
    }));

    for (const item of copiedItems) {
      scheduleItemEnter(item.id);
    }

    setItems((currentItems) => {
      const shouldReplacePlaceholder =
        visibleItems.length === 1 &&
        isQuoteEditorLineItemBlank(visibleItems[0]);

      return shouldReplacePlaceholder
        ? copiedItems
        : [...currentItems, ...copiedItems];
    });
    setIsLibraryOpen(false);
  }

  return {
    clearLineItemTimers,
    insertPricingEntry,
    removeItem,
    saveLineItemToPricing,
    scheduleItemEnter,
    updateItem,
  };
}
