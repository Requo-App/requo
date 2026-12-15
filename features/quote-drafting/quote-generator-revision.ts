/**
 * Revision merging: carried-over items keep the owner's saved pricing when
 * no verified library candidate matches.
 */
import "server-only";

import {
  type AiQuoteDraftItem,
} from "@/features/quote-drafting/types";
import {
  sourceForKind,
  type HydrationContext,
} from "./quote-generator-hydrate";
import {
  clampPrice,
  clampQuantity,
  MAX_NAME_LENGTH,
  truncate,
} from "./quote-generator-shared";
/**
 * Carried-over revision items are resolved against candidates by exact
 * description match. A verified match re-applies the saved library price;
 * otherwise the owner's saved price is preserved and the item is marked
 * owner-set (the owner already priced it on a previous version).
 */
function resolveCarriedOverItem(
  currentItem: { description: string; quantity: number; unitPriceInCents: number },
  ctx: HydrationContext,
): AiQuoteDraftItem {
  const key = currentItem.description.trim().toLowerCase();

  for (const candidate of ctx.candidates) {
    if (candidate.name.toLowerCase() === key) {
      const item = candidate.items.length === 1 ? candidate.items[0] : null;
      if (item) {
        return {
          name: truncate(currentItem.description, MAX_NAME_LENGTH),
          description: currentItem.description,
          quantity: clampQuantity(item.quantity),
          unitPriceInCents: clampPrice(item.unitPriceInCents),
          pricingSource: sourceForKind(candidate.kind),
          pricingSourceLabel: candidate.name,
          confidence: "high",
          reviewStatus: "matched",
          aiProductStatus: "verified",
          aiEvidence: {
            entryId: candidate.entryId,
            itemId: item.itemId,
            sourceLabel: candidate.name,
            matchType: "exact",
            reason: `Verified from "${candidate.name}".`,
          },
          aiKnowledgeCitations: [],
          reason: `Carried over from previous version; matched "${candidate.name}".`,
        };
      }
    }

    for (const candidateItem of candidate.items) {
      if (candidateItem.description.trim().toLowerCase() === key) {
        return {
          name: truncate(currentItem.description, MAX_NAME_LENGTH),
          description: currentItem.description,
          quantity: clampQuantity(candidateItem.quantity),
          unitPriceInCents: clampPrice(candidateItem.unitPriceInCents),
          pricingSource: sourceForKind(candidate.kind),
          pricingSourceLabel: candidate.name,
          confidence: "high",
          reviewStatus: "matched",
          aiProductStatus: "verified",
          aiEvidence: {
            entryId: candidate.entryId,
            itemId: candidateItem.itemId,
            sourceLabel: candidate.name,
            matchType: "exact",
            reason: `Verified from "${candidate.name}".`,
          },
          aiKnowledgeCitations: [],
          reason: `Carried over from previous version; matched "${candidate.name}".`,
        };
      }
    }
  }

  // No library match: the owner already accepted this price on a previous
  // version — preserve it as owner-set.
  return {
    name: truncate(currentItem.description, MAX_NAME_LENGTH),
    description: currentItem.description,
    quantity: clampQuantity(currentItem.quantity),
    unitPriceInCents: clampPrice(currentItem.unitPriceInCents),
    pricingSource: "owner_brief",
    pricingSourceLabel: null,
    confidence: "high",
    reviewStatus: "matched",
    aiProductStatus: "owner_set",
    aiEvidence: {
      entryId: null,
      itemId: null,
      sourceLabel: null,
      matchType: "none",
      reason: "Price carried over from the previous quote version.",
    },
    aiKnowledgeCitations: [],
    reason: "Carried over from previous version.",
  };
}

/**
 * For revisions: start with the current items as the base (resolved
 * deterministically), then append genuinely new AI items that don't
 * duplicate carried items.
 */
export function mergeRevisionWithCurrentItems(
  aiItems: AiQuoteDraftItem[],
  currentItemsData: Array<{
    description: string;
    quantity: number;
    unitPriceInCents: number;
  }>,
  ctx: HydrationContext,
): AiQuoteDraftItem[] {
  const result: AiQuoteDraftItem[] = [];
  const seenDescriptions = new Set<string>();

  for (const currentItem of currentItemsData) {
    const key = currentItem.description.trim().toLowerCase();
    if (!key || seenDescriptions.has(key)) {
      continue;
    }

    seenDescriptions.add(key);
    result.push(resolveCarriedOverItem(currentItem, ctx));
  }

  for (const aiItem of aiItems) {
    const descLower = aiItem.description.trim().toLowerCase();
    const nameLower = (aiItem.name || "").trim().toLowerCase();

    if (!descLower || seenDescriptions.has(descLower)) {
      continue;
    }

    let tooSimilar = false;
    for (const existing of seenDescriptions) {
      if (
        existing.includes(descLower) ||
        descLower.includes(existing) ||
        (nameLower && (existing.includes(nameLower) || nameLower.includes(existing)))
      ) {
        tooSimilar = true;
        break;
      }
    }

    if (tooSimilar) {
      continue;
    }

    seenDescriptions.add(descLower);
    result.push(aiItem);
  }

  return result;
}

