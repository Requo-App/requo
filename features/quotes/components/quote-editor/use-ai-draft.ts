"use client";

import type { Dispatch, SetStateAction } from "react";

import { toast } from "@/components/shared/notify";
import { generateQuoteDraftAction } from "@/features/quote-drafting/actions";
import type {
  AiQuoteDraft,
  AiQuoteMissingInfoItem,
  AiQuoteReadiness,
} from "@/features/quote-drafting/types";
import type { QuoteLinkedInquirySummary } from "@/features/quotes/types";
import {
  centsToMoneyInput,
  createQuoteEditorLineItem,
  createQuoteEditorLineItemValue,
  parseCurrencyInputToCents,
} from "@/features/quotes/utils";

import type { EditorLineItem } from "./types";

/** AI draft application and generation for the quote editor. */
export function useQuoteEditorAiDraft({
  aiClarificationMessage,
  businessSlug,
  clearLineItemTimers,
  items,
  linkedInquiry,
  notes,
  revisionComment,
  scheduleItemEnter,
  setAiClarificationMessage,
  setAiGenerationId,
  setAiMissingInfo,
  setAiReadiness,
  setIsAiGenerating,
  setItems,
  title,
}: {
  aiClarificationMessage: string | null;
  businessSlug: string;
  clearLineItemTimers: () => void;
  items: EditorLineItem[];
  linkedInquiry: QuoteLinkedInquirySummary | null;
  notes: string;
  revisionComment?: string | null;
  scheduleItemEnter: (itemId: string) => void;
  setAiClarificationMessage: Dispatch<SetStateAction<string | null>>;
  setAiGenerationId: Dispatch<SetStateAction<string | null>>;
  setAiMissingInfo: Dispatch<SetStateAction<AiQuoteMissingInfoItem[]>>;
  setAiReadiness: Dispatch<SetStateAction<AiQuoteReadiness | null>>;
  setIsAiGenerating: Dispatch<SetStateAction<boolean>>;
  setItems: Dispatch<SetStateAction<EditorLineItem[]>>;
  title: string;
}) {
  function applyAiDraft(draft: AiQuoteDraft) {
    clearLineItemTimers();

    const draftItems = draft.items.length
      ? draft.items.map((item) =>
          createQuoteEditorLineItemValue({
            description: item.description,
            quantity: String(item.quantity),
            unitPrice: centsToMoneyInput(item.unitPriceInCents),
            aiReview: {
              name: item.name,
              pricingSource: item.pricingSource,
              pricingSourceLabel: item.pricingSourceLabel,
              confidence: item.confidence,
              reviewStatus: item.reviewStatus,
              reason: item.reason,
            },
            aiProductStatus: item.aiProductStatus ?? undefined,
            aiProductLibraryEntryId: item.aiEvidence?.entryId ?? null,
            aiProductLibraryItemId: item.aiEvidence?.itemId ?? null,
            aiEvidence: item.aiEvidence,
          }),
        )
      : [createQuoteEditorLineItem()];

    setItems(draftItems.map((item) => ({ ...item, isAiGenerated: true })));
    setAiReadiness(draft.readiness);
    setAiGenerationId(draft.aiGenerationId);
    // Preserve previously-surfaced missing info on regeneration: if the model
    // returns nothing this round, the older list is still relevant for the
    // owner. Only replace when the new draft brings its own list.
    if (draft.missingInfo.length) {
      setAiMissingInfo(draft.missingInfo);
    }
    if (draft.clarificationMessage || draft.missingInfo.length) {
      setAiClarificationMessage(
        draft.clarificationMessage ?? aiClarificationMessage,
      );
    }

    for (const item of draftItems) {
      scheduleItemEnter(item.id);
    }

    // Clear glow after animation completes
    setTimeout(() => {
      setItems((currentItems) =>
        currentItems.map((item) => ({ ...item, isAiGenerated: false })),
      );
    }, 2500);
  }

  async function generateWithAi() {
    setIsAiGenerating(true);

    const formData = new FormData();
    if (linkedInquiry) {
      formData.set("inquiryId", linkedInquiry.id);
    }

    // Combine the quote title and notes into the brief so the assistant has
    // the owner's full context, not just the title. Works for both manual
    // quotes and ones linked to an inquiry (notes there add extra context on
    // top of the inquiry record).
    const briefParts: string[] = [];
    if (title.trim()) {
      briefParts.push(`Quote title: ${title.trim()}`);
    }
    if (notes.trim()) {
      briefParts.push(`Owner notes:\n${notes.trim()}`);
    }
    // The brief field is capped at 2000 chars by the server schema.
    // Trim from the start of the notes section if needed; the title is short.
    const MAX_BRIEF_LENGTH = 2000;
    let brief = briefParts.join("\n\n");
    if (brief.length > MAX_BRIEF_LENGTH) {
      brief = brief.slice(0, MAX_BRIEF_LENGTH);
    }

    if (brief) {
      formData.set("brief", brief);
    }

    if (revisionComment) {
      formData.set("revisionComment", revisionComment);

      // Pass current line items as both text (for prompt) and JSON (for merge logic)
      const validItems = items.filter((item) => item.description.trim());

      const currentItemsSummary = validItems
        .map((item) => {
          const qty = parseInt(item.quantity, 10) || 1;
          const price = item.unitPrice.trim() || "0";
          return `- ${item.description.trim()} (qty: ${qty}, unit price: $${price})`;
        })
        .join("\n");

      if (currentItemsSummary) {
        formData.set("currentItems", currentItemsSummary);
      }

      const currentItemsJson = validItems.map((item) => ({
        description: item.description.trim(),
        quantity: parseInt(item.quantity, 10) || 1,
        unitPriceInCents: parseCurrencyInputToCents(item.unitPrice),
      }));

      if (currentItemsJson.length > 0) {
        formData.set("currentItemsJson", JSON.stringify(currentItemsJson));
      }
    }

    const result = await generateQuoteDraftAction(businessSlug, {}, formData);

    setIsAiGenerating(false);

    if (result.error) {
      toast.error(result.error);
      return;
    }

    if (result.draft) {
      applyAiDraft(result.draft);
      const { itemsNeedingReview, missingInfo } = result.draft;
      if (itemsNeedingReview > 0) {
        toast.warning(
          itemsNeedingReview === 1
            ? "Line items generated. 1 item needs your pricing review."
            : `Line items generated. ${itemsNeedingReview} items need your pricing review.`,
        );
      } else if (missingInfo.length) {
        toast.success("Line items generated. Missing details found.");
      } else {
        toast.success("Line items generated.");
      }
    }
  }

  return { applyAiDraft, generateWithAi };
}
