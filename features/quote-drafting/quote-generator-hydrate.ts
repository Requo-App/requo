/**
 * Stage D: deterministic hydration of draft items against pricing
 * candidates, package expansion, verification/repair, and readiness.
 */
import "server-only";

import {
  type AiQuoteDraftItem,
  type AiQuoteDraftItemConfidence,
  type AiQuoteDraftItemPricingSource,
  type AiQuoteDraftItemReviewStatus,
  type AiQuoteKnowledgeCitation,
  type AiQuoteMissingInfoItem,
  type AiQuoteProductStatus,
  type AiQuoteReadiness,
} from "@/features/quote-drafting/types";
import {
  resolvePricingCandidate,
  type PricingCandidate,
} from "@/features/quote-drafting/pricing-retrieval";
import {
  type KnowledgeEvidence,
} from "@/features/knowledge/retrieval";
import { computeQuoteAiReadiness } from "@/features/quotes/utils";
import {
  clampPrice,
  clampQuantity,
  fallbackNameFromDescription,
  MAX_NAME_LENGTH,
  MAX_PRICING_SOURCE_LABEL_LENGTH,
  MAX_REASON_LENGTH,
  truncate,
  type RawDraftItem,
} from "./quote-generator-shared";
// ---------------------------------------------------------------------------
// Stage D: deterministic hydration + verification
// ---------------------------------------------------------------------------

export type HydrationContext = {
  candidates: PricingCandidate[];
  currency: string;
  evidenceById: Map<string, KnowledgeEvidence>;
};

export function sourceForKind(kind: PricingCandidate["kind"]): AiQuoteDraftItemPricingSource {
  switch (kind) {
    case "package":
      return "pricing_library_package";
    case "template":
      return "pricing_library_block";
    default:
      return "pricing_library_block";
  }
}

/**
 * Hydrates one model item into a grounded draft item.
 *
 * The model never authors prices: prices are loaded from the retrieved
 * pricing candidates (which were themselves loaded from the database).
 * - verified: candidate entry is `exact` and the model claimed `exact` with a
 *   resolvable item → saved price applied.
 * - suggested: candidate is only `suggested` (or claimed weaker than exact) →
 *   candidate price shown but owner confirmation required.
 * - unpriced: no candidate, unknown ids, currency mismatch, or context-only
 *   source (past quotes, knowledge, owner brief) → zero price.
 */
export function hydrateDraftItem(
  raw: RawDraftItem,
  ctx: HydrationContext,
): AiQuoteDraftItem {
  const description = truncate(raw.description, 400);
  const name = truncate(
    raw.name?.trim() ? raw.name : fallbackNameFromDescription(description),
    MAX_NAME_LENGTH,
  );
  let quantity = clampQuantity(raw.quantity);
  const reason =
    truncate(raw.reason, MAX_REASON_LENGTH) ||
    "No reason provided by the assistant.";

  const citations: AiQuoteKnowledgeCitation[] = (raw.knowledgeCitationIds ?? [])
    .map((id) => ctx.evidenceById.get(id))
    .filter((evidence): evidence is KnowledgeEvidence => Boolean(evidence))
    .slice(0, 6)
    .map((evidence) => ({
      sourceType: evidence.sourceType,
      sourceId: evidence.sourceId,
      chunkId: evidence.chunkId,
      title: evidence.title,
    }));

  const resolution = resolvePricingCandidate({
    candidates: ctx.candidates,
    entryId: raw.pricingCandidateId,
    itemId: raw.pricingItemId,
    claimedMatchType: raw.matchType,
    currency: ctx.currency,
  });

  let reviewStatus: AiQuoteDraftItemReviewStatus = "needs_review";
  let unitPriceInCents = 0;
  let aiProductStatus: AiQuoteProductStatus = "unpriced";
  let pricingSource: AiQuoteDraftItemPricingSource = "none";
  let pricingSourceLabel: string | null = null;
  let confidence: AiQuoteDraftItemConfidence = "low";
  let aiEvidence: AiQuoteDraftItem["aiEvidence"] = {
    entryId: resolution?.entry.entryId ?? null,
    itemId: resolution?.item?.itemId ?? null,
    sourceLabel: resolution?.entry.name ?? null,
    matchType: "none",
    reason:
      resolution?.reason ??
      "No pricing candidate selected. The owner must price this line item.",
  };

  if (resolution) {
    const source = sourceForKind(resolution.entry.kind);
    pricingSource = source;
    pricingSourceLabel = truncate(resolution.entry.name, MAX_PRICING_SOURCE_LABEL_LENGTH);
    confidence = resolution.entry.matchType === "exact" ? "high" : "medium";

    if (resolution.verified) {
      // The saved price — never the model's price.
      unitPriceInCents = clampPrice(resolution.item?.unitPriceInCents ?? 0);
      reviewStatus = "matched";
      aiProductStatus = "verified";
      // The saved price belongs to the quantity it was authored for. The
      // model chose the quantity, and the quantity multiplies the DB unit
      // price — so an exact match takes the quantity from the priced item
      // instead of from the model.
      if (resolution.item) {
        quantity = clampQuantity(resolution.item.quantity);
      }
      aiEvidence = {
        entryId: resolution.entry.entryId,
        itemId: resolution.item?.itemId ?? null,
        sourceLabel: resolution.entry.name,
        matchType: "exact",
        reason: resolution.reason,
      };
    } else if (resolution.item) {
      // Suggested: candidate price shown, owner confirmation required.
      unitPriceInCents = clampPrice(resolution.item.unitPriceInCents);
      reviewStatus = "needs_review";
      aiProductStatus = "suggested";
      aiEvidence = {
        entryId: resolution.entry.entryId,
        itemId: resolution.item.itemId,
        sourceLabel: resolution.entry.name,
        matchType: "suggested",
        reason: resolution.reason,
      };
    } else {
      reviewStatus = "needs_review";
      aiProductStatus = "unpriced";
      aiEvidence = {
        entryId: resolution.entry.entryId,
        itemId: null,
        sourceLabel: resolution.entry.name,
        matchType: "none",
        reason: resolution.reason,
      };
    }
  }

  // Context-only sources (past_quote, business_memory, owner_brief) never
  // produce a price. The model's claimed source labels are ignored entirely;
  // only candidate ids can resolve to a price.
  return {
    name: name || truncate(description, MAX_NAME_LENGTH),
    description,
    quantity,
    unitPriceInCents,
    pricingSource,
    pricingSourceLabel,
    confidence,
    reviewStatus,
    aiProductStatus,
    aiEvidence,
    aiKnowledgeCitations: citations,
    reason,
  };
}

/**
 * Expands package selections from canonical saved package items and rejects
 * model rows that duplicate package contents.
 */
export function expandPackageItemsFromCandidates(
  items: AiQuoteDraftItem[],
  candidates: PricingCandidate[],
): AiQuoteDraftItem[] {
  const packageIds = new Set(
    items
      .filter((item) => item.aiEvidence?.matchType === "exact")
      .map((item) => item.aiEvidence?.entryId)
      .filter((id): id is string => Boolean(id)),
  );

  if (packageIds.size === 0) {
    return items;
  }

  const packageItemDescriptions = new Set<string>();
  for (const candidate of candidates) {
    if (packageIds.has(candidate.entryId) && candidate.kind === "package") {
      for (const item of candidate.items) {
        packageItemDescriptions.add(item.description.trim().toLowerCase());
      }
    }
  }

  const expanded: AiQuoteDraftItem[] = [];
  const emittedPackageIds = new Set<string>();

  for (const item of items) {
    const entryId = item.aiEvidence?.entryId;

    if (entryId && packageIds.has(entryId)) {
      const candidate = candidates.find(
        (c) => c.entryId === entryId && c.kind === "package",
      );

      if (candidate && candidate.items.length > 0) {
        if (emittedPackageIds.has(entryId)) {
          continue;
        }

        emittedPackageIds.add(entryId);

        for (const packageItem of candidate.items) {
          expanded.push({
            name: truncate(packageItem.description, MAX_NAME_LENGTH),
            description: truncate(packageItem.description, 400),
            quantity: clampQuantity(packageItem.quantity),
            unitPriceInCents: clampPrice(packageItem.unitPriceInCents),
            pricingSource: "pricing_library_package",
            pricingSourceLabel: candidate.name,
            confidence: "high",
            reviewStatus: "matched",
            aiProductStatus: "verified",
            aiEvidence: {
              entryId: candidate.entryId,
              itemId: packageItem.itemId,
              sourceLabel: candidate.name,
              matchType: "exact",
              reason: `From "${candidate.name}" package.`,
            },
            aiKnowledgeCitations: item.aiKnowledgeCitations,
            reason: `From "${candidate.name}" package.`,
          });
        }

        continue;
      }
    }

    const descriptionKey = item.description.trim().toLowerCase();
    if (descriptionKey && packageItemDescriptions.has(descriptionKey)) {
      continue;
    }

    expanded.push(item);
  }

  return expanded;
}

function verifyGroundedDraft(
  items: AiQuoteDraftItem[],
): string[] {
  const errors: string[] = [];

  for (const item of items) {
    if (item.unitPriceInCents > 0) {
      if (
        item.aiProductStatus !== "verified" &&
        item.aiProductStatus !== "suggested" &&
        item.aiProductStatus !== "owner_set"
      ) {
        errors.push(`Item "${item.description}" has a price without an authorized pricing status.`);
      }
    }

    if (item.aiProductStatus === "verified") {
      if (!item.aiEvidence?.entryId || !item.aiEvidence.itemId) {
        errors.push(`Item "${item.description}" is verified but lacks source entry/item ids.`);
      }

      if (item.aiEvidence?.matchType !== "exact") {
        errors.push(`Item "${item.description}" is verified without an exact source match.`);
      }
    }

    if (item.aiEvidence?.matchType === "exact" && (!item.aiEvidence.entryId || !item.aiEvidence.itemId)) {
      errors.push(`Item "${item.description}" cites an exact match without ids.`);
    }
  }

  return errors;
}

/**
 * Attempts one constrained repair pass, then re-verifies. Any remaining
 * violation is a safe failure — the draft is rejected rather than sent
 * with unsupported data.
 */
export function repairGroundedDraft(items: AiQuoteDraftItem[]) {
  let errors = verifyGroundedDraft(items);

  if (errors.length === 0) {
    return { ok: true as const, items };
  }

  // Repair pass: zero out every unauthorized price and demote to needs_review.
  const repaired = items.map((item) => {
    if (item.unitPriceInCents > 0 && item.aiProductStatus !== "owner_set") {
      const unauthorized =
        item.aiProductStatus !== "verified" && item.aiProductStatus !== "suggested";

      if (unauthorized || !item.aiEvidence?.entryId || !item.aiEvidence.itemId) {
        return {
          ...item,
          unitPriceInCents: 0,
          reviewStatus: "needs_review" as const,
          aiProductStatus: "unpriced" as const,
          aiEvidence: item.aiEvidence
            ? { ...item.aiEvidence, matchType: "none" as const, reason: "Verifier rejected the source; price reset for owner review." }
            : item.aiEvidence,
        };
      }
    }

    return item;
  });

  errors = verifyGroundedDraft(repaired);

  if (errors.length > 0) {
    return { ok: false as const, errors };
  }

  return { ok: true as const, items: repaired };
}

/**
 * Server-computed readiness. Never trusted from the model, and never trusted
 * from the browser: the quote mutations recompute it with the same helper
 * from the provenance that is actually persisted.
 */
export function computeQuoteReadiness(
  items: AiQuoteDraftItem[],
  missingInfo: AiQuoteMissingInfoItem[],
): AiQuoteReadiness {
  return (
    computeQuoteAiReadiness({ items, missingInfo }) ??
    // Every draft item carries a server-assigned status, so the fallback is
    // unreachable in practice. It keeps the return type non-nullable.
    "ready"
  );
}

