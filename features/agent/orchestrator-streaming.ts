import "server-only";

import { stepCountIs, streamText } from "ai";
import { resolveChatFallbackModel } from "@/lib/ai/chat-fallback";
import {
  CHAT_TOKEN_BUDGETS,
  compactMessages,
  estimateChatRequestTokens,
  measurePromptOverhead,
} from "@/lib/ai/token-budget";
import { getEffectivePlanForBusiness } from "@/lib/billing/subscription-service";
import { agentTools } from "@/features/agent/tools";
import { buildAiSdkMessages } from "@/features/agent/message-service";
import { startAgentRun } from "@/features/agent/telemetry";
import type {
  AgentToolContext,
  QualificationState,
  SessionMetadata,
} from "@/features/agent/types";
import {
  AGENT_SYSTEM_USER_ID,
  AGENT_UNAVAILABLE_COPY,
  buildSystemPrompt,
} from "./orchestrator-shared";
import { createAgentStreamCallbacks } from "./orchestrator-settlement";
import type {
  ChatModelResolution,
  SessionData,
} from "./orchestrator-streaming-types";

import type { AgentConfig } from "@/features/agent/types";

/** Build tool context, system prompt, bounded history, and resolve the
 * fallback model chain for one turn. */
export async function buildAgentChatContext({
  business,
  config,
  effectivePlan,
  freshState,
  sessionId,
}: {
  business: SessionData["business"];
  config: AgentConfig | null | undefined;
  effectivePlan: Awaited<ReturnType<typeof getEffectivePlanForBusiness>>;
  freshState: QualificationState & {
    proposedInquiry?: import("@/features/agent/types").ProposedInquiry | null;
  };
  sessionId: string;
}) {
    // Build tool context (pre-validated, never from user input or LLM output)
    // The orchestrator is given the currently staged proposal so a revision
    // starts from the current values rather than re-deriving from the
    // transcript.
    const toolContext: AgentToolContext = {
      sessionId,
      businessId: business.id,
      business: {
        id: business.id,
        name: business.name,
        slug: business.slug,
        plan: effectivePlan,
        shortDescription: business.shortDescription,
        contactEmail: business.contactEmail,
        inquiryFormConfig: business.inquiryFormConfig,
      },
      state: freshState as QualificationState,
    };

    // Build system prompt first so overhead is measured, not guessed.
    const systemPrompt = buildSystemPrompt({
      businessName: business.name,
      config,
      state: freshState,
      businessType: (business as { businessType?: string | null }).businessType ?? null,
    });
    const measuredOverhead = measurePromptOverhead(systemPrompt, agentTools);

    // Build a bounded conversation context before selecting a provider.
    // buildAiSdkMessages already drops empty rows (Google rejects part-less
    // messages) and orders by (createdAt, id) for stable replay.
    const conversationHistory = compactMessages(
      await buildAiSdkMessages(sessionId),
      CHAT_TOKEN_BUDGETS.agent.input,
    );

    const estimatedTokens = estimateChatRequestTokens(
      conversationHistory,
      CHAT_TOKEN_BUDGETS.agent.output,
      measuredOverhead,
    );

    // Public Agent: fastest provider that genuinely fits short turns.
    const chatModel = await resolveChatFallbackModel({
      profile: "agent_chat",
      estimatedTokens,
      telemetry: {
        userId: AGENT_SYSTEM_USER_ID,
        businessId: business.id,
        taskType: "agent_conversation",
      },
    });
    const { fallbackModel, serving, attemptTrail } = chatModel;

  return {
    attemptTrail,
    conversationHistory,
    fallbackModel,
    serving,
    systemPrompt,
    toolContext,
  };
}

/** Start the telemetry run and stream the model turn with tool-step
 * persistence and finish/abort/error settlement. */
export async function streamAgentTurn({
  abortSignal,
  attemptTrail,
  business,
  conversationHistory,
  fallbackModel,
  onRunStarted,
  searchAttempts,
  serving,
  sessionId,
  sessionMetadata,
  settleUsage,
  systemPrompt,
  toolContext,
}: {
  abortSignal?: AbortSignal;
  attemptTrail: ChatModelResolution["attemptTrail"];
  business: { id: string };
  conversationHistory: Awaited<ReturnType<typeof buildAiSdkMessages>>;
  fallbackModel: ChatModelResolution["fallbackModel"];
  onRunStarted: (runId: string) => void;
  searchAttempts: number;
  serving: ChatModelResolution["serving"];
  sessionId: string;
  sessionMetadata: SessionMetadata;
  settleUsage: (inputTokens: number, outputTokens: number) => Promise<void>;
  systemPrompt: string;
  toolContext: AgentToolContext;
}) {
    // Start telemetry run (with the first candidate — the fallback wrapper
    // attributes the serving model in onFinish for messages and logging).
    const run = await startAgentRun({
      businessId: business.id,
      sessionId,
      model: serving.model,
      provider: serving.provider,
      metadata: {
        searchAttempts,
      },
    });

    onRunStarted(run.id);
    const startedAt = Date.now();

    // Invoke AI SDK with streaming and tools (AI SDK v6 API)
    const result = streamText({
      model: fallbackModel,
      system: systemPrompt,
      messages: conversationHistory,
      tools: agentTools,
      toolChoice: "auto",
      // Up to four tool steps plus a final text step: chained tool calls must
      // still leave room for the closing answer, otherwise the turn ends
      // with zero text.
      stopWhen: stepCountIs(5),
      // The fallback wrapper owns retries across providers. SDK-level retries
      // would repeat the whole candidate chain and double-charge quota.
      maxRetries: 0,
      // Cancellation must reach the provider: an aborted turn that keeps
      // running spends tokens the visitor already walked away from.
      abortSignal,
      // Retrieval and qualification, not prose.
      temperature: 0.2,
      maxOutputTokens: CHAT_TOKEN_BUDGETS.agent.output,
      providerOptions: {
        // Gemini thinks by default with no cap: reasoning tokens can eat the
        // whole per-step budget and emit no candidate text. The budget cannot
        // be 0 — the 3.x generation rejects that outright with "Request
        // contains an invalid argument" — so 1 is the lowest value every
        // Gemini catalog entry accepts (3.5 Flash-Lite, 2.5 Flash, 2.5 Pro).
        // Keys for other providers are ignored, so this is safe shared.
        google: { thinkingConfig: { thinkingBudget: 1, includeThoughts: false } },
      },
      experimental_context: toolContext,
      ...createAgentStreamCallbacks({
        attemptTrail,
        business,
        run,
        searchAttempts,
        serving,
        sessionId,
        sessionMetadata,
        settleUsage,
        startedAt,
      }),
    });

    return result.toUIMessageStreamResponse({
      onError: () => AGENT_UNAVAILABLE_COPY,
    });
}
