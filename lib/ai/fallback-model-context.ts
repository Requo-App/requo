import "server-only";

import { getCorrelationId, newCorrelationId } from "@/lib/observability/correlation";

import type { FallbackModelOptions } from "./fallback-model-candidates";

/**
 * Per-wrapper fallback state shared by the generate/stream dispatch loops:
 * options, routing correlation, the preferred candidate for later steps,
 * and providers cooling down after auth failures.
 */
export type FallbackContext = {
  opts: FallbackModelOptions;
  modelIds: FallbackModelOptions["modelIds"];
  maxAttempts: number;
  estimatedTokens: FallbackModelOptions["estimatedTokens"];
  telemetry: FallbackModelOptions["telemetry"];
  routingCorrelationId: string | null;
  preferredModelId: `${string}:${string}` | undefined;
  coolingProviders: Set<string>;
  onModelSelected: FallbackModelOptions["onModelSelected"];
  onAttemptFailed: FallbackModelOptions["onAttemptFailed"];
};

export function createFallbackContext(
  opts: FallbackModelOptions,
): FallbackContext {
  const { modelIds, onModelSelected, onAttemptFailed } = opts;
  const maxAttempts = opts.maxAttempts ?? 5;
  const estimatedTokens = opts.estimatedTokens;
  const telemetry = opts.telemetry;
  const routingCorrelationId = telemetry
    ? (getCorrelationId() ?? newCorrelationId("ai"))
    : null;
  // `streamText` calls the same model once per tool step. Once a fallback
  // candidate has served a step successfully, try it first for the remaining
  // steps in that turn instead of repeatedly burning the attempt budget on
  // providers that already failed moments earlier.
  return {
    opts,
    modelIds,
    maxAttempts,
    estimatedTokens,
    telemetry,
    routingCorrelationId,
    preferredModelId: undefined,
    coolingProviders: new Set<string>(),
    onModelSelected,
    onAttemptFailed,
  };
}
