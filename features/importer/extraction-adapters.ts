import "server-only";

import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModel } from "ai";

type ExtractedTextPayload = Extract<
  ExtractedPayload,
  { kind: "text" }
>;
import { env, isGeminiConfigured } from "@/lib/env";
import { getProviderById } from "@/lib/config/ai";
import { importerMaxExtractedChars } from "@/features/importer/types";
import type { ExtractedPayload } from "@/features/importer/extractors";

// ---------------------------------------------------------------------------
// Extraction adapters
//
// Extraction is capability-aware: never send a document to a provider that
// cannot read it. Each adapter states what it can consume, and the caller
// either uses a native capability or converts the input locally (PDF → text)
// before dispatch. Deterministic extractors remain available when no capable
// adapter exists.
// ---------------------------------------------------------------------------

export type ExtractionCapabilities = {
  /** Native PDF input (the provider reads PDF bytes itself). */
  pdf: boolean;
  /** Image input. */
  images: boolean;
  /** Strict JSON response mode. */
  jsonMode: boolean;
};

export type ExtractionContent =
  | Array<{ type: "text"; text: string }>
  | Array<
      | { type: "text"; text: string }
      | { type: "file"; data: string; mediaType: string }
    >;

export type ExtractionAdapter = {
  /** Registry model id, e.g. `google:gemini-3.8-flash`. */
  modelId: `${string}:${string}`;
  /** Provider id from configuration. */
  providerId: string;
  capabilities: ExtractionCapabilities;
  /** Build the SDK model for this adapter, or null when unconfigured. */
  buildModel(): LanguageModel | null;
  /** Build the message content for a sanitised payload. */
  buildContent(payload: ExtractedPayload, text: string): ExtractionContent;
  timeoutMs: number;
};

const GEMINI_TIMEOUT_MS = 30_000;
const OPENAI_COMPATIBLE_TIMEOUT_MS = 45_000;

function googleAdapter(modelId: `${string}:${string}`): ExtractionAdapter {
  const model = modelId.slice("google:".length);
  return {
    modelId,
    providerId: "google",
    capabilities: { pdf: true, images: true, jsonMode: true },
    buildModel() {
      if (!isGeminiConfigured || !env.GEMINI_API_KEY) return null;
      return createGoogleGenerativeAI({ apiKey: env.GEMINI_API_KEY })(model);
    },
    buildContent(payload, text) {
      if (payload.kind === "pdf") {
        return [
          {
            type: "file",
            data: payload.base64,
            mediaType: "application/pdf",
          },
          {
            type: "text",
            text: `File name: ${payload.fileName}\nExtract structured data from this document as described by the system instructions.`,
          },
        ];
      }
      return [
        {
          type: "text",
          text: `File name: ${payload.fileName}\n\nDocument content:\n${text}`,
        },
      ];
    },
    timeoutMs: GEMINI_TIMEOUT_MS,
  };
}

function openAICompatibleAdapter(
  modelId: `${string}:${string}`,
  providerId: string,
): ExtractionAdapter {
  return {
    modelId,
    providerId,
    // Text/vision capable endpoints can consume text and images; PDFs are
    // converted locally because there is no native PDF claim here.
    capabilities: { pdf: false, images: true, jsonMode: false },
    buildModel() {
      const provider = getProviderById(providerId);
      if (!provider?.baseUrl) return null;
      const apiKey = provider.apiKeyEnv
        ? process.env[provider.apiKeyEnv]?.trim()
        : undefined;
      return createOpenAICompatible({
        name: provider.id,
        baseURL: provider.baseUrl,
        ...(apiKey ? { apiKey } : {}),
        ...(provider.headers ? { headers: provider.headers } : {}),
      })(modelId.slice(providerId.length + 1));
    },
    buildContent(_payload, text) {
      return [{ type: "text", text }];
    },
    timeoutMs: OPENAI_COMPATIBLE_TIMEOUT_MS,
  };
}

/**
 * Resolve one adapter per configured extraction model id. Unsupported
 * providers (Groq, OpenRouter, Cloudflare) are skipped rather than guessed at.
 */
export function resolveExtractionAdapters(
  modelIds: ReadonlyArray<`${string}:${string}`>,
): ExtractionAdapter[] {
  const adapters: ExtractionAdapter[] = [];
  for (const modelId of modelIds) {
    const providerId = modelId.split(":")[0] ?? "";
    if (providerId === "google") {
      adapters.push(googleAdapter(modelId));
      continue;
    }
    const provider = getProviderById(providerId);
    if (provider?.kind === "openai-compatible") {
      adapters.push(openAICompatibleAdapter(modelId, providerId));
    }
  }
  return adapters;
}

/**
 * Extract text from a local PDF so a non-PDF-native adapter can still read it.
 * Returns null on malformed input, blank documents, or parser failure.
 */
export async function pdfToText(base64: string): Promise<string | null> {
  try {
    const bytes = Buffer.from(base64, "base64");
    if (bytes.length === 0) return null;
    const { extractText: unpdfExtractText } = await import("unpdf");
    const { text } = await unpdfExtractText(bytes, { mergePages: true });
    const cleaned = typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
    if (!cleaned) return null;
    return cleaned.slice(0, importerMaxExtractedChars);
  } catch {
    return null;
  }
}

/** Whether an adapter can consume this payload without a local conversion. */
export function adapterSupportsPayload(
  adapter: ExtractionAdapter,
  payload: ExtractedPayload,
): payload is ExtractedTextPayload {
  return payload.kind === "text" || adapter.capabilities.pdf;
}
