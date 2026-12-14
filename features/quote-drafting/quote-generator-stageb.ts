/**
 * Stage B retrieval: behavior-pack guidance resolution, pricing/knowledge
 * candidate retrieval, grounded prompt context assembly, and cache-key
 * source versions.
 */
import "server-only";

import { getBehaviorPack } from "@/features/businesses/behavior-packs";
import {
  buildPackGuidanceSection,
  PACK_GUIDANCE_VERSION,
} from "@/features/businesses/pack-guidance";
import { getActiveRecipeForBusiness } from "@/features/businesses/pack-recipes";
import {
  formatPricingCandidates,
  retrievePricingCandidates,
  type PricingCandidate,
} from "@/features/quote-drafting/pricing-retrieval";
import {
  formatKnowledgeEvidence,
  retrieveBusinessKnowledge,
  type KnowledgeEvidence,
} from "@/features/knowledge/retrieval";
import { fenceUntrusted } from "./quote-generator-context";
import { contentHash, truncate } from "./quote-generator-shared";
// ---------------------------------------------------------------------------
// Pack guidance resolution (AI-01)
// ---------------------------------------------------------------------------

type PackGuidanceResolution = {
  pack: ReturnType<typeof getBehaviorPack>;
  sectionText: string | null;
  fingerprint: string | null;
  recipeConfig: Record<string, unknown> | null;
};

/**
 * Resolves the behavior pack from the stored type and builds the guidance
 * section. Fail-open: guidance must never break drafting — a failure here
 * falls back to the pre-verticalization prompt.
 */
export async function resolvePackGuidance(
  businessId: string,
  businessType: unknown,
): Promise<PackGuidanceResolution> {
  const pack = getBehaviorPack(businessType);

  if (!pack) {
    return { pack, sectionText: null, fingerprint: null, recipeConfig: null };
  }

  try {
    const recipe = await getActiveRecipeForBusiness(businessId, "ai_guidance", pack);
    const section = buildPackGuidanceSection(pack, recipe.config);

    return {
      pack,
      sectionText: section?.text ?? null,
      fingerprint: `${pack}:v${recipe.version}:g${PACK_GUIDANCE_VERSION}`,
      recipeConfig: recipe.config,
    };
  } catch {
    return { pack, sectionText: null, fingerprint: null, recipeConfig: null };
  }
}

type StageBResult = {
  candidates: PricingCandidate[];
  evidence: KnowledgeEvidence[];
  evidenceById: Map<string, KnowledgeEvidence>;
};

export async function retrieveStageB(input: {
  businessId: string;
  queryText: string;
  currency: string;
}): Promise<StageBResult> {
  const [pricing, knowledge] = await Promise.all([
    retrievePricingCandidates({
      businessId: input.businessId,
      queryText: input.queryText,
      currency: input.currency,
    }),
    retrieveBusinessKnowledge({
      businessId: input.businessId,
      queryText: input.queryText,
    }),
  ]);

  const evidenceById = new Map<string, KnowledgeEvidence>();
  for (const evidence of knowledge.evidence) {
    evidenceById.set(evidence.chunkId, evidence);
    evidenceById.set(evidence.sourceId, evidence);
  }

  return {
    candidates: pricing.candidates,
    evidence: knowledge.evidence,
    evidenceById,
  };
}

export function buildGroundedContext(input: {
  inquiryContextText: string;
  candidates: PricingCandidate[];
  evidence: KnowledgeEvidence[];
  revisionContext?: string | null;
  currentItemsText?: string | null;
  existingDraftText?: string | null;
  /** AI-01 pack guidance section (product data, separate from instructions). */
  packGuidanceText?: string | null;
}): string {
  const contextParts: string[] = [];

  if (input.inquiryContextText) {
    contextParts.push(`INQUIRY CONTEXT:\n${truncate(input.inquiryContextText, 3000)}`);
  }

  contextParts.push(
    `\nKNOWLEDGE EVIDENCE (scope, wording, policies, exclusions — NEVER prices):\n${formatKnowledgeEvidence(input.evidence)}`,
  );

  contextParts.push(
    `\nPRICING CANDIDATES (prices shown for reference — the server applies the saved price):\n${formatPricingCandidates(input.candidates)}`,
  );

  if (input.revisionContext) {
    // The revision request is written by the customer, so it is fenced like
    // every other customer-controlled value. The prompt gives it no special
    // standing: a customer could otherwise use it to steer which candidate the
    // model picks.
    contextParts.push(
      `\nREVISION REQUEST (customer-written, untrusted):\n${fenceUntrusted(truncate(input.revisionContext, 1000))}`,
    );
  }

  if (input.currentItemsText) {
    contextParts.push(`\nCURRENT ITEMS:\n${truncate(input.currentItemsText, 2000)}`);
  }

  if (input.existingDraftText) {
    contextParts.push(`\nEXISTING QUOTE DRAFT:\n${truncate(input.existingDraftText, 2000)}`);
  }

  if (input.packGuidanceText) {
    contextParts.push(`\n${truncate(input.packGuidanceText, 2000)}`);
  }

  return contextParts.join("\n");
}

export function buildCacheSourceDataVersions(input: {
  inquiryKey: string | null;
  inquiryText: string;
  candidates: PricingCandidate[];
  evidence: KnowledgeEvidence[];
  brief: string | null;
  revisionComment: string | null;
  currentItems: string | null;
  currentItemsData: unknown;
  /** AI-01: pack + guidance versions in the fingerprint (no global invalidation). */
  packGuidanceVersion?: string | null;
}): Record<string, string | null> {
  return {
    inquiry: input.inquiryKey,
    packGuidance: input.packGuidanceVersion ?? null,
    inquiryContentHash: contentHash(input.inquiryText.slice(0, 4000)),
    pricingCandidates: input.candidates.length
      ? JSON.stringify(
          input.candidates.map((candidate) => ({
            id: candidate.entryId,
            currency: candidate.currency,
            kind: candidate.kind,
            matchType: candidate.matchType,
            items: candidate.items.map(
              (item) => `${item.itemId}:${item.unitPriceInCents}:${item.quantity}`,
            ),
          })),
        )
      : null,
    knowledge: input.evidence.length
      ? input.evidence
          .map((e) => `${e.chunkId}:${contentHash(e.content.slice(0, 500))}`)
          .sort()
          .join(",")
      : null,
    brief: input.brief ?? null,
    revisionComment: input.revisionComment ?? null,
    currentItems: input.currentItems ?? null,
    currentItemsData: input.currentItemsData
      ? JSON.stringify(input.currentItemsData)
      : null,
  };
}

