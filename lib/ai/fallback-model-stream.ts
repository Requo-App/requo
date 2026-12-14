/**
 * Fallback stream mechanics: reservation-settling observation, head
 * peeking for immediate-failure detection, and head re-emission.
 */
import "server-only";

import type {
  LanguageModelV3StreamPart,
  LanguageModelV3StreamResult,
} from "@ai-sdk/provider";

import {
  recordModelFailure,
  recordModelSuccess,
  type ModelCapacityReservation,
} from "@/lib/ai/capacity-selector";
import {
  classifyProviderFailure,
} from "@/lib/ai/errors";

// ---------------------------------------------------------------------------
// Fallback Language Model — cross-model resilience that preserves streaming
//
import {
  safeBookkeeping,
  usageFromProvider,
} from "./fallback-model-bookkeeping";
/**
 * Observe the provider stream so the reservation settles against real usage,
 * not the estimate. The stream itself is passed through unchanged: tool-call,
 * text, reasoning, and error parts keep their order.
 */
export function observeReservationStream(
  stream: ReadableStream<LanguageModelV3StreamPart>,
  modelId: `${string}:${string}`,
  reservation: ModelCapacityReservation,
  startedAt: number,
  onStreamFailure: (() => void) | undefined,
  isTurnAborted: () => boolean,
): ReadableStream<LanguageModelV3StreamPart> {
  const reader = stream.getReader();
  let finished = false;
  let settled = false;
  let failureNoted = false;

  const settleOnce = async (
    usage?: { inputTokens: number; outputTokens: number },
  ) => {
    if (settled) return;
    settled = true;
    await safeBookkeeping(
      usage ? reservation.settle(usage) : reservation.settle(),
    );
  };

  const noteFailure = (error: unknown, turnAborted: boolean) => {
    if (failureNoted) return;
    failureNoted = true;
    // A mid-stream timeout is a provider failure; the turn's own abort is not.
    const kind = classifyProviderFailure(error, { turnAborted }).kind;
    if (kind === "cancelled") return;
    onStreamFailure?.();
    void recordModelFailure(modelId, kind).catch(() => {});
  };

  const releaseReader = () => {
    try {
      reader.releaseLock();
    } catch {
      // Ignore — the reader may already be released on error paths.
    }
  };

  // Pull-based passthrough: the observer only reads when the consumer asks for
  // the next part, so a slow consumer applies backpressure to the provider
  // stream instead of the observer draining it eagerly.
  return new ReadableStream<LanguageModelV3StreamPart>({
    async pull(controller) {
      if (finished) return;

      try {
        const { done, value } = await reader.read();
        if (done) {
          finished = true;
          // A stream that closes without a finish part has unknown usage.
          // Keeping the estimate is the conservative choice.
          await settleOnce();
          releaseReader();
          controller.close();
          return;
        }

        if (value.type === "finish") {
          await settleOnce(usageFromProvider(value.usage));
          if (!failureNoted) {
            void recordModelSuccess(modelId, Date.now() - startedAt).catch(
              () => {},
            );
          }
        } else if (value.type === "error") {
          await settleOnce();
          noteFailure(value.error, isTurnAborted());
        }

        controller.enqueue(value);
      } catch (error) {
        // A consumer cancel closes this stream first; the failing enqueue is
        // not a provider failure and must not be recorded as one.
        const wasCancelled = finished;
        finished = true;
        await settleOnce();
        if (!wasCancelled) noteFailure(error, isTurnAborted());
        try {
          controller.error(error);
        } catch {
          // Ignore — the consumer may already have cancelled the stream.
        }
        releaseReader();
      }
    },
    async cancel(reason) {
      finished = true;
      // Caller walked away mid-stream: the request still counts, and the
      // provider may already have spent the token hold. Keep the estimate.
      await settleOnce();
      try {
        await reader.cancel(reason);
      } catch {
        // Ignore — cancelling an already-closed reader is a no-op.
      }
      releaseReader();
    },
  });
}

/**
 * Peek the head of a model stream. Buffers through the first non-`stream-start`
 * part (one part of buffering, streaming is otherwise preserved). When that
 * head is `{type: "error"}` nothing reached the client yet, so the caller
 * should treat it as an immediate failure and fall back.
 */
export async function peekHead(
  result: LanguageModelV3StreamResult,
): Promise<{
  buffered: LanguageModelV3StreamPart[];
  head: LanguageModelV3StreamPart | undefined;
  reader: ReadableStreamDefaultReader<LanguageModelV3StreamPart>;
  doneEarly: boolean;
}> {
  const reader = result.stream.getReader();
  const buffered: LanguageModelV3StreamPart[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        return { buffered, head: undefined, reader, doneEarly: true };
      }
      buffered.push(value);
      if (value.type !== "stream-start") {
        return { buffered, head: value, reader, doneEarly: false };
      }
    }
  } catch (error) {
    // A read throw before any content is an immediate failure. Release the
    // lock before propagating so the next candidate starts clean.
    try {
      reader.releaseLock();
    } catch {
      // Ignore — the stream is already errored.
    }
    throw error;
  }
}

export function reemitWithHead(
  buffered: LanguageModelV3StreamPart[],
  reader: ReadableStreamDefaultReader<LanguageModelV3StreamPart>,
): ReadableStream<LanguageModelV3StreamPart> {
  return new ReadableStream<LanguageModelV3StreamPart>({
    async start(controller) {
      try {
        for (const part of buffered) {
          controller.enqueue(part);
        }
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          controller.enqueue(value);
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      } finally {
        try {
          reader.releaseLock();
        } catch {
          // Ignore — the reader may already be released on error paths.
        }
      }
    },
    async cancel(reason) {
      try {
        await reader.cancel(reason);
      } catch {
        // Ignore — cancelling an already-closed reader is a no-op.
      }
    },
  });
}

