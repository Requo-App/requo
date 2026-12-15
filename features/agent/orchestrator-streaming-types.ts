import "server-only";

import type { resolveChatFallbackModel } from "@/lib/ai/chat-fallback";
import type { loadSessionByToken } from "@/features/agent/session-service";

export type ChatModelResolution = Awaited<
  ReturnType<typeof resolveChatFallbackModel>
>;
export type SessionData = NonNullable<
  Awaited<ReturnType<typeof loadSessionByToken>>
>;
