import { beforeEach, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  generate: vi.fn(),
  quotaState: vi.fn(),
  recordUsage: vi.fn(),
  recordTokens: vi.fn(),
  markExhausted: vi.fn(),
  compatibleModel: vi.fn(() => ({})),
}));

vi.mock("ai", () => ({ generateText: mocks.generate }));
vi.mock("@ai-sdk/google", () => ({ createGoogleGenerativeAI: () => () => ({}) }));
vi.mock("@ai-sdk/openai-compatible", () => ({
  createOpenAICompatible: () => mocks.compatibleModel,
}));
vi.mock("@/lib/env", () => ({
  env: { GEMINI_API_KEY: "synthetic-test-key" },
  isGeminiConfigured: true,
}));
vi.mock("@/lib/ai/catalog", () => ({
  EXTRACTION_MODEL_IDS: ["local:test-model"],
}));
vi.mock("@/lib/config/features", () => ({
  isImporterExtractionEnabled: () => true,
}));
vi.mock("@/lib/config/ai", () => ({
  getProviderById: (id: string) =>
    id === "local"
      ? {
          id: "local",
          kind: "openai-compatible",
          baseUrl: "http://127.0.0.1:11434/v1",
          apiKeyEnv: null,
          enabled: true,
          builtin: false,
        }
      : undefined,
}));
vi.mock("@/lib/ai/capacity-selector", () => ({
  getModelQuotaState: mocks.quotaState,
  recordModelUsage: mocks.recordUsage,
  recordModelTokenUsageDetailed: mocks.recordTokens,
  markModelExhausted: mocks.markExhausted,
}));
vi.mock("unpdf", () => ({
  extractText: vi.fn(async () => ({ text: "" })),
}));

import {
  adapterSupportsPayload,
  resolveExtractionAdapters,
} from "@/features/importer/extraction-adapters";
import { aiExtractFromFile } from "@/features/importer/ai-extractor";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.quotaState.mockResolvedValue("available");
});

it("resolves adapters with explicit capabilities and skips unsupported providers", () => {
  const adapters = resolveExtractionAdapters([
    "google:gemini-test",
    "local:test-model",
    "groq:some-model",
  ]);

  expect(adapters).toHaveLength(2);
  expect(adapters[0].capabilities).toEqual({
    pdf: true,
    images: true,
    jsonMode: true,
  });
  expect(adapters[1].capabilities).toEqual({
    pdf: false,
    images: true,
    jsonMode: false,
  });
  expect(adapters[1].providerId).toBe("local");
});

it("never offers a PDF to an adapter without native PDF support", () => {
  const [gemini, compatible] = resolveExtractionAdapters([
    "google:gemini-test",
    "local:test-model",
  ]);
  const pdf = {
    kind: "pdf" as const,
    base64: "AA==",
    fileName: "prices.pdf",
  };
  const text = { kind: "text" as const, text: "x", fileName: "x.txt", truncated: false };

  expect(adapterSupportsPayload(gemini, pdf)).toBe(true);
  expect(adapterSupportsPayload(compatible, pdf)).toBe(false);
  expect(adapterSupportsPayload(compatible, text)).toBe(true);
});

it("disables extraction clearly for a PDF when no adapter can read it and local extraction fails", async () => {
  const result = await aiExtractFromFile({
    destination: "pricing",
    payload: { kind: "pdf", base64: "not-valid-base64!!!", fileName: "prices.pdf" },
  });

  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error).toContain("no configured provider can read it");
  }
  expect(mocks.generate).not.toHaveBeenCalled();
});

it("uses an OpenAI-compatible adapter for text payloads", async () => {
  mocks.generate.mockResolvedValue({
    text: JSON.stringify({
      entries: [
        {
          name: "Deep clean",
          items: [{ description: "Deep clean", quantity: 1, unitPrice: "125.00" }],
        },
      ],
    }),
    usage: { inputTokens: 10, outputTokens: 5 },
  });

  const result = await aiExtractFromFile({
    destination: "pricing",
    payload: {
      kind: "text",
      text: "Deep clean, 125.00",
      fileName: "prices.txt",
      truncated: false,
    },
  });

  expect(result.ok).toBe(true);
  expect(mocks.compatibleModel).toHaveBeenCalledWith("test-model");
  expect(mocks.recordUsage).toHaveBeenCalledWith("local:test-model");
});
