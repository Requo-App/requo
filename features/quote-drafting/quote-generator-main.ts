/**
 * Grounded quote-draft generation entry point: context assembly, Stage B
 * retrieval, model invocation with fallback/cache/usage accounting, and
 * finalization. Re-exported by `quote-generator.ts`.
 */
import "server-only";

import { getInquiryAssistantContextForBusiness } from "@/features/quote-drafting/queries";
import { sanitizeAiInput } from "@/lib/ai/input-sanitizer";
import { getAiCanaryToken } from "@/lib/ai/canary";
import { filterAiOutput } from "@/lib/ai/output-filter";
import { logAiSecurityEvent } from "@/lib/ai/security-events";
import {
  type AiQuoteDraft,
} from "@/features/quote-drafting/types";
import { db } from "@/lib/db/client";
import { businesses } from "@/lib/db/schema";
import {
  estimateTokens,
  generateWithFallback,
  logAiInvocation,
  getCachedOutput,
} from "@/lib/ai";
import type { UsageReservation } from "@/lib/ai/usage-limiter";
import type {
  AiCompletionRequest,
  AiQualityTier,
  AiProviderName,
  CacheKeyComponents,
} from "@/lib/ai";
import type { PlanTier } from "@/lib/plans/plans";
import { buildQuoteDraftPrompt } from "@/features/quote-drafting/prompts/quote-draft";
import { eq } from "drizzle-orm";
import { formatInquiryContextLines } from "./quote-generator-context";
import {
  finalizeDraft,
  parseModelDraftResponse,
} from "./quote-generator-finalize";
import { extractJsonObject } from "./quote-generator-json";
import {
  buildCacheSourceDataVersions,
  buildGroundedContext,
  resolvePackGuidance,
  retrieveStageB,
} from "./quote-generator-stageb";
import {
  contentHash,
  GROUNDED_DRAFT_PROMPT_VERSION,
  groundedDraftResponseSchema,
  truncate,
} from "./quote-generator-shared";
// ---------------------------------------------------------------------------
// Quote draft generation
// ---------------------------------------------------------------------------

type GenerateQuoteDraftInput = {
  businessId: string;
  userId: string;
  /** Effective plan for the business — scopes the recorded credit weight. */
  plan: PlanTier;
  inquiryId?: string | null;
  brief?: string | null;
  revisionComment?: string | null;
  currentItems?: string | null;
  /** Structured current items for revision merging. */
  currentItemsData?: Array<{
    description: string;
    quantity: number;
    unitPriceInCents: number;
  }> | null;
  /**
   * The reserved credit for this invocation. The reserved row settles with
   * the real token weight instead of a second usage row being written.
   */
  usageReservation?: UsageReservation;
};

type GenerateQuoteDraftResult =
  | { ok: true; draft: AiQuoteDraft }
  | { ok: false; error: string };

export async function generateQuoteDraftForBusiness(
  input: GenerateQuoteDraftInput,
): Promise<GenerateQuoteDraftResult> {
  const [businessRow] = await db
    .select({
      id: businesses.id,
      name: businesses.name,
      slug: businesses.slug,
      businessType: businesses.businessType,
      shortDescription: businesses.shortDescription,
      defaultCurrency: businesses.defaultCurrency,
      defaultQuoteNotes: businesses.defaultQuoteNotes,
    })
    .from(businesses)
    .where(eq(businesses.id, input.businessId))
    .limit(1);

  if (!businessRow) {
    return {
      ok: false,
      error: "That business could not be found.",
    };
  }

  // --- AI Input Sanitization ---
  const userInputText = [input.brief ?? "", input.revisionComment ?? ""]
    .filter(Boolean)
    .join(" ");

  if (userInputText.trim()) {
    const sanitization = await sanitizeAiInput(userInputText);

    if (sanitization.status === "rejected") {
      await logAiSecurityEvent({
        eventType: "injection_rejected",
        patternMatched: sanitization.patterns.join(", "),
        userId: input.userId,
        businessId: input.businessId,
        rawInput: userInputText,
      });
      return {
        ok: false,
        error: "Your input could not be processed. Please rephrase your request.",
      };
    }

    if (sanitization.status === "sanitized") {
      await logAiSecurityEvent({
        eventType: "injection_detected",
        patternMatched: sanitization.patterns.join(", "),
        userId: input.userId,
        businessId: input.businessId,
        rawInput: userInputText,
      });
      if (input.brief) {
        const briefSanitization = await sanitizeAiInput(input.brief);
        if (briefSanitization.status !== "rejected") {
          input = { ...input, brief: briefSanitization.output };
        }
      }
      if (input.revisionComment) {
        const revisionSanitization = await sanitizeAiInput(input.revisionComment);
        if (revisionSanitization.status !== "rejected") {
          input = { ...input, revisionComment: revisionSanitization.output };
        }
      }
    }
  }

  const currency = businessRow.defaultCurrency;

  // Stage A: inquiry context.
  const inquiryContext = input.inquiryId
    ? await getInquiryAssistantContextForBusiness({
        businessId: input.businessId,
        inquiryId: input.inquiryId,
      })
    : null;

  if (input.inquiryId && !inquiryContext) {
    return {
      ok: false,
      error: "That linked inquiry could not be found.",
    };
  }

  const inquiryText = inquiryContext
    ? [
        inquiryContext.inquiry.subject ?? "",
        inquiryContext.inquiry.details ?? "",
        inquiryContext.inquiry.serviceName ?? "",
      ]
        .filter(Boolean)
        .join(" ")
    : input.brief ?? "";

  // Stage B: retrieve knowledge evidence and pricing candidates.
  const stageB = await retrieveStageB({
    businessId: input.businessId,
    queryText: inquiryText,
    currency,
  });

  const inquiryContextText = inquiryContext
    ? await formatInquiryContextLines(inquiryContext)
    : input.brief?.trim()
      ? `Owner brief:\n${truncate(input.brief, 2000)}`
      : "";

  const taskType = "quote_draft" as const;
  const revisionContext = input.revisionComment?.trim() || null;
  const currentItemsText = input.currentItems?.trim() || null;

  // AI-01 (a): pack guidance injected into grounded-context assembly.
  const packGuidance = await resolvePackGuidance(input.businessId, businessRow.businessType);

  // Stage C: structured draft generation.
  const systemInstructions = buildQuoteDraftPrompt(
    buildGroundedContext({
      inquiryContextText,
      candidates: stageB.candidates,
      evidence: stageB.evidence,
      revisionContext,
      currentItemsText,
      packGuidanceText: packGuidance.sectionText,
    }),
  );

  const userMessage = [
    "Business and inquiry context is below. Generate the quote draft now.",
    "Return zero prices and select pricing candidate ids only — the server applies the saved prices.",
  ].join("\n");

  const taskConfig = {
    temperature: 0.3,
    maxOutputTokens: 4000,
    qualityTier: "balanced" as const,
    cacheTTL: 3600,
  };

  const promptVersionHash = contentHash(systemInstructions);

  const completionRequest: AiCompletionRequest = {
    messages: [
      { role: "system", content: systemInstructions },
      { role: "user", content: userMessage },
    ],
    temperature: taskConfig.temperature,
    maxOutputTokens: taskConfig.maxOutputTokens,
    qualityTier: taskConfig.qualityTier as AiQualityTier,
    routingProfile: "quote_draft",
    estimatedTokens:
      estimateTokens(systemInstructions + userMessage) +
      taskConfig.maxOutputTokens,
    telemetry: {
      userId: input.userId,
      businessId: input.businessId,
      taskType,
    },
  };

  // Cache fingerprint: prompt version + template hash + source data hashes.
  const cacheKey: CacheKeyComponents = {
    businessId: input.businessId,
    userId: input.userId,
    taskType,
    promptVersion: `${GROUNDED_DRAFT_PROMPT_VERSION}:${promptVersionHash}`,
    modelTier: taskConfig.qualityTier as AiQualityTier,
    sourceDataVersions: buildCacheSourceDataVersions({
      inquiryKey: inquiryContext
        ? `${inquiryContext.inquiry.id}:${inquiryContext.inquiry.createdAt.toISOString()}`
        : null,
      inquiryText,
      candidates: stageB.candidates,
      evidence: stageB.evidence,
      brief: input.brief ?? null,
      revisionComment: input.revisionComment ?? null,
      currentItems: input.currentItems ?? null,
      currentItemsData: input.currentItemsData,
      packGuidanceVersion: packGuidance.fingerprint,
    }),
  };

  const cachedOutput = await getCachedOutput(cacheKey);

  if (cachedOutput) {
    // Cache hit: re-run the deterministic hydration/verification so the
    // cached response is never trusted without verification.
    const cachedJson = extractJsonObject(cachedOutput.text);

    if (cachedJson) {
      try {
        const cachedParsed = JSON.parse(cachedJson);
        const cachedValidation = groundedDraftResponseSchema.safeParse(cachedParsed);

        if (cachedValidation.success) {
          const cachedDraft = await finalizeDraft({
            businessId: input.businessId,
            userId: input.userId,
            plan: input.plan,
            taskType,
            title: cachedValidation.data.title,
            notes: cachedValidation.data.notes,
            rationale: cachedValidation.data.rationale,
            pricingLibraryEntryId: cachedValidation.data.pricingLibraryEntryId,
            rawItems: cachedValidation.data.items,
            rawMissingInfo: cachedValidation.data.missingInfo,
            rawClarification: cachedValidation.data.clarificationMessage,
            candidates: stageB.candidates,
            currency,
            evidenceById: stageB.evidenceById,
            currentItemsData: (input as GenerateQuoteDraftInput).currentItemsData ?? null,
            model: cachedOutput.model,
            provider: cachedOutput.provider as AiProviderName,
            taskConfig: { ...taskConfig, cacheTTL: 0 },
            cacheKey,
            responseText: cachedOutput.text,
            responseUsage: cachedOutput.usage,
            responseModel: cachedOutput.model,
            responseProvider: cachedOutput.provider,
            startTime: Date.now(),
            fromCache: true,
            usageReservation: input.usageReservation,
          });

          if (cachedDraft) {
            const cacheStartTime = Date.now();
            await logAiInvocation({
              userId: input.userId,
              businessId: input.businessId,
              taskType,
              model: cachedOutput.model,
              provider: cachedOutput.provider,
              inputTokens: 0,
              outputTokens: 0,
              cacheHit: true,
              latencyMs: Date.now() - cacheStartTime,
              status: "success",
            }).catch((logError) => {
              console.warn("[quote-generator] Failed to log cache hit:", logError);
            });

            return { ok: true, draft: cachedDraft };
          }
        }
      } catch {
        // Cached data is corrupt — fall through to fresh generation.
      }
    }
  }

  // Cache miss: invoke AI.
  const startTime = Date.now();

  try {
    const response = await generateWithFallback(completionRequest);

    // --- AI Output Filtering ---
    // The fragments must be instruction text the model would only echo when
    // it leaked the system prompt. Schema field names ("matchType",
    // "unitPriceInCents") are part of the requested JSON shape and must never
    // be listed here — redacting them would corrupt the structured output.
    const outputFilterResult = filterAiOutput(
      response.text,
      [
        "MONETARY RULES (CRITICAL",
        "You NEVER set prices",
        "PACKAGE RULES:",
      ],
      { canaryToken: getAiCanaryToken() },
    );
    if (outputFilterResult.status === "redacted") {
      await logAiSecurityEvent({
        eventType: "output_redacted",
        patternMatched: outputFilterResult.redactedPatterns.join(", "),
        userId: input.userId,
        businessId: input.businessId,
        rawInput: response.text.slice(0, 200),
      });
    }
    const filteredResponseText = outputFilterResult.output;

    const parsed = await parseModelDraftResponse(filteredResponseText);

    if (!parsed) {
      return {
        ok: false,
        error: "The assistant returned an incomplete draft. Try again.",
      };
    }

    const draft = await finalizeDraft({
      businessId: input.businessId,
      userId: input.userId,
      plan: input.plan,
      taskType,
      title: parsed.title,
      notes: parsed.notes,
      rationale: parsed.rationale,
      pricingLibraryEntryId: parsed.pricingLibraryEntryId,
      rawItems: parsed.items,
      rawMissingInfo: parsed.missingInfo,
      rawClarification: parsed.clarificationMessage,
      candidates: stageB.candidates,
      currency,
      evidenceById: stageB.evidenceById,
      model: response.model,
      provider: response.provider as AiProviderName,
      taskConfig,
      cacheKey,
      responseText: response.text,
      responseUsage: response.usage,
      responseModel: response.model,
      responseProvider: response.provider,
      startTime,
      pack: packGuidance.pack,
      packGuidanceRecipeConfig: packGuidance.recipeConfig,
      usageReservation: input.usageReservation,
    });

    if (!draft) {
      return {
        ok: false,
        error: "The assistant returned no usable line items. Try again.",
      };
    }

    return { ok: true, draft };
  } catch (error) {
    const latencyMs = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : "AI provider error";

    await logAiInvocation({
      userId: input.userId,
      businessId: input.businessId,
      taskType,
      model: "unknown",
      provider: "unknown",
      inputTokens: 0,
      outputTokens: 0,
      cacheHit: false,
      latencyMs,
      status: "error",
      errorMessage,
    }).catch((logError) => {
      console.warn("[quote-generator] Failed to log error:", logError);
    });

    console.error("Failed to generate quote draft.", error);

    return {
      ok: false,
      error:
        "The assistant could not generate a quote draft right now. Try again in a moment.",
    };
  }
}

