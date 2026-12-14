/**
 * Draft finalization (hydrate/verify/merge/readiness orchestration) and
 * model-response parsing against the grounded schema.
 */
import "server-only";

import { z } from "zod";

import { prefixedId } from "@/lib/ids";
import {
  type AiQuoteDraft,
} from "@/features/quote-drafting/types";
import {
  normalizeAiQuoteClarificationMessage,
  normalizeAiQuoteMissingInfo,
} from "@/features/quote-drafting/quote-missing-info";
import { getBehaviorPack } from "@/features/businesses/behavior-packs";
import {
  applyPackMissingInfoCriticality,
} from "@/features/businesses/pack-guidance";
import {
  type PricingCandidate,
} from "@/features/quote-drafting/pricing-retrieval";
import {
  type KnowledgeEvidence,
} from "@/features/knowledge/retrieval";
import {
  logAiInvocation,
  recordUsage,
  releaseUsageReservation,
  settleUsageReservation,
  startCooldown,
  computeUsageWeight,
  setCachedOutput,
} from "@/lib/ai";
import type { UsageReservation } from "@/lib/ai/usage-limiter";
import type {
  AiQualityTier,
  AiProviderName,
  CacheKeyComponents,
  CachedAiOutput,
} from "@/lib/ai";
import type { PlanTier } from "@/lib/plans/plans";
import {
  computeQuoteReadiness,
  expandPackageItemsFromCandidates,
  hydrateDraftItem,
  repairGroundedDraft,
} from "./quote-generator-hydrate";
import {
  extractJsonObject,
  parseJsonSafe,
} from "./quote-generator-json";
import { mergeRevisionWithCurrentItems } from "./quote-generator-revision";
import {
  groundedDraftResponseSchema,
  MAX_DRAFT_ITEMS,
  PRICED_REVIEW_STATUSES,
  truncate,
  type RawDraftItem,
} from "./quote-generator-shared";
export async function finalizeDraft(input: {
  businessId: string;
  userId: string;
  /** Plan in effect for this invocation — scopes the recorded credit weight. */
  plan: PlanTier;
  taskType: "quote_draft" | "quote_improvement";
  title: string;
  notes: string | null;
  rationale: string | null;
  pricingLibraryEntryId: string | null;
  rawItems: RawDraftItem[];
  rawMissingInfo: Array<{ label: string; question: string; critical?: boolean }>;
  rawClarification: string | null;
  candidates: PricingCandidate[];
  currency: string;
  evidenceById: Map<string, KnowledgeEvidence>;
  /** Revision-only: current items to carry over deterministically. */
  currentItemsData?: Array<{
    description: string;
    quantity: number;
    unitPriceInCents: number;
  }> | null;
  model: string;
  provider: AiProviderName;
  taskConfig: { temperature: number; maxOutputTokens: number; qualityTier: AiQualityTier; cacheTTL: number };
  cacheKey: CacheKeyComponents;
  responseText: string;
  responseUsage: { promptTokens?: number; outputTokens?: number } | undefined;
  responseModel: string;
  responseProvider: string;
  startTime: number;
  /** Cache hits skip usage deduction and cooldown. */
  fromCache?: boolean;
  /**
   * The reserved credit for this invocation. When present the reserved row
   * settles with the real weight instead of a second row being written.
   */
  usageReservation?: UsageReservation;
  /**
   * AI-01 (b): pack for missing-information criticality overlay. Applied to
   * fresh generations only — cached outputs keep the attribution of the
   * version under which they were generated.
   */
  pack?: ReturnType<typeof getBehaviorPack>;
  packGuidanceRecipeConfig?: Record<string, unknown> | null;
}): Promise<AiQuoteDraft | null> {
  const hydrationContext = {
    candidates: input.candidates,
    currency: input.currency,
    evidenceById: input.evidenceById,
  };

  // Stage D: hydrate every item deterministically.
  const hydrated = input.rawItems.map((item) =>
    hydrateDraftItem(item, hydrationContext),
  );

  const merged =
    input.taskType === "quote_draft" &&
    input.currentItemsData &&
    input.currentItemsData.length > 0
      ? mergeRevisionWithCurrentItems(hydrated, input.currentItemsData, hydrationContext)
      : hydrated;

  const expanded = expandPackageItemsFromCandidates(
    merged.filter((item) => item.description.length > 0),
    input.candidates,
  ).slice(0, MAX_DRAFT_ITEMS);

  if (expanded.length === 0) {
    return null;
  }

  // Verifier: one constrained repair pass, then safe failure.
  const verification = repairGroundedDraft(expanded);

  if (!verification.ok) {
    console.error(
      "[quote-generator] Draft failed verification after repair:",
      verification.errors.join("; "),
    );
    return null;
  }

  const items = verification.items;
  const normalizedMissingInfo = normalizeAiQuoteMissingInfo(input.rawMissingInfo);
  const missingInfo =
    input.fromCache || !input.pack
      ? normalizedMissingInfo
      : applyPackMissingInfoCriticality(
          normalizedMissingInfo,
          input.pack,
          input.packGuidanceRecipeConfig ?? null,
        );
  const clarificationMessage = normalizeAiQuoteClarificationMessage({
    message: input.rawClarification,
    missingInfo,
  });

  const knownEntryId = input.pricingLibraryEntryId
    ? input.candidates.find(
        (candidate) =>
          candidate.entryId === input.pricingLibraryEntryId &&
          candidate.currency === input.currency,
      )?.entryId ?? null
    : null;

  const itemsNeedingReview = items.filter(
    (item) => !PRICED_REVIEW_STATUSES.has(item.reviewStatus),
  ).length;

  const citations = Array.from(
    new Map(
      items.flatMap((item) => item.aiKnowledgeCitations).map((citation) => [citation.chunkId, citation]),
    ).values(),
  );

  const readiness = computeQuoteReadiness(items, missingInfo);

  const draft: AiQuoteDraft = {
    title: truncate(input.title, 160),
    notes: input.notes?.trim() ? truncate(input.notes, 4000) : null,
    items,
    missingInfo,
    clarificationMessage,
    pricingLibraryEntryId: knownEntryId,
    rationale: input.rationale?.trim() ? truncate(input.rationale, 600) : null,
    model: input.model,
    provider: input.provider,
    itemsNeedingReview,
    readiness,
    aiGenerationId: prefixedId("qgen"),
    knowledgeCitations: citations,
  };

  // Cache only the final verified draft — the fingerprint includes candidate
  // prices and knowledge hashes, so a stale price can never be served.
  if (input.taskConfig.cacheTTL > 0 && !input.fromCache) {
    const cachedResult: CachedAiOutput = {
      text: input.responseText,
      model: input.responseModel,
      provider: input.responseProvider,
      createdAt: new Date().toISOString(),
      usage: input.responseUsage,
    };

    await setCachedOutput(input.cacheKey, cachedResult, input.taskConfig.cacheTTL);
  }

  if (input.fromCache) {
    // A cached draft spent no tokens: release the reserved credit so the
    // cache hit is free, exactly like the usage recording below skips it.
    if (input.usageReservation) {
      await releaseUsageReservation(input.usageReservation).catch((error) => {
        console.warn("[quote-generator] Failed to release AI credit:", error);
      });
    }

    return draft;
  }

  // Weight the credit against the tokens this draft actually spent. Falls back
  // to the fixed per-task weight only when the provider reported no usage.
  const weight = computeUsageWeight(input.taskType, {
    inputTokens: input.responseUsage?.promptTokens,
    outputTokens: input.responseUsage?.outputTokens,
  });

  if (input.usageReservation) {
    // The reservation row IS the usage event — settle it rather than adding
    // a second row for the same invocation.
    await settleUsageReservation(input.usageReservation, weight).catch((error) => {
      console.warn("[quote-generator] Failed to settle AI credit:", error);
    });
  } else {
    await recordUsage(
      input.userId,
      input.businessId,
      input.taskType,
      weight,
      input.plan,
    );
  }
  await startCooldown(input.userId, input.taskType);

  await logAiInvocation({
    businessId: input.businessId,
    taskType: input.taskType,
    model: input.responseModel,
    provider: input.responseProvider,
    inputTokens: input.responseUsage?.promptTokens ?? 0,
    outputTokens: input.responseUsage?.outputTokens ?? 0,
    cacheHit: false,
    latencyMs: Date.now() - input.startTime,
    status: "success",
    userId: input.userId,
  }).catch((logError) => {
    console.warn("[quote-generator] Failed to log invocation:", logError);
  });

  return draft;
}

export async function parseModelDraftResponse(
  responseText: string,
): Promise<z.infer<typeof groundedDraftResponseSchema> | null> {
  const rawJson = extractJsonObject(responseText);

  if (!rawJson) {
    // The raw text can echo the customer's own message, so it is not logged
    // verbatim — only its length and a short prefix.
    console.error(
      `[quote-generator] No JSON found in response. Length=${responseText.length} Preview=${responseText.slice(0, 120)}`,
    );
    return null;
  }

  const parsedJson = parseJsonSafe(rawJson);

  if (parsedJson === null) {
    console.error(
      `[quote-generator] JSON parse failed. Length=${rawJson.length} Preview=${rawJson.slice(0, 120)}`,
    );
    return null;
  }

  const validation = groundedDraftResponseSchema.safeParse(parsedJson);

  if (!validation.success) {
    console.error(
      "[quote-generator] Zod validation failed:",
      JSON.stringify(validation.error.issues.slice(0, 5)),
    );
    return null;
  }

  return validation.data;
}

