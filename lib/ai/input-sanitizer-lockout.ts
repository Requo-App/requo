import "server-only";

import { cacheLayer } from "@/lib/ai/cache-layer";
import { logAiSecurityEvent } from "@/lib/ai/security-events";

export const LOCKOUT_THRESHOLD = 3;
const LOCKOUT_TTL_SECONDS = 3600; // 1 hour

/**
 * Increments the per-conversation injection counter and logs a security event
 * when the lockout threshold is reached.
 */
export async function incrementLockoutCounter(conversationId: string): Promise<void> {
  try {
    const newCount = await cacheLayer.increment(
      `inj:${conversationId}`,
      LOCKOUT_TTL_SECONDS,
    );

    if (newCount >= LOCKOUT_THRESHOLD) {
      await logAiSecurityEvent({
        eventType: "conversation_locked",
        patternMatched: "lockout_threshold_reached",
        rawInput: `conversationId:${conversationId}`,
      });
    }
  } catch {
    // Cache Layer unavailable: skip counter increment, log warning
    console.warn(
      "[input-sanitizer] Failed to increment lockout counter for conversation:",
      conversationId,
    );
  }
}

