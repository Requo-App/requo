/** Reservation counter construction: every enforced dimension for one model. */
/**
 * Atomic capacity reservation (single durable transaction across every
 * enforced dimension) and the candidate selection entry point built on it.
 */
import "server-only";

import {
  CLOUDFLARE_DAILY_NEURON_POOL,
  getNeuronPoolOverride,
  quotaLimit,
} from "@/lib/ai/catalog";
import type { CacheReservationCounter } from "@/lib/ai/cache-layer";
import {
  dayTtlSeconds,
  getNeuronKey,
  getProviderKey,
  getRpdKey,
  getRpmKey,
  getTpdKey,
  getTpmKey,
  providerOf,
  RPM_TTL_SECONDS,
  TPM_TTL_SECONDS,
  type AccountingEntry,
} from "./capacity-selector-keys";

export type ReservationCounter = CacheReservationCounter & {
  kind: "request" | "tokens" | "neurons";
};

export function reservationCountersFor(
  modelId: string,
  entry: AccountingEntry,
  estimatedTokens: number,
): ReservationCounter[] {
  const provider = providerOf(modelId);
  const dayTtl = dayTtlSeconds(entry.dayResets);
  const counters: ReservationCounter[] = [];

  const add = (
    kind: ReservationCounter["kind"],
    key: string,
    limit: number | null,
    amount: number,
    ttlSeconds: number,
  ) => {
    if (!limit) return;
    // A zero estimate is still a modelled bucket: keep the counter so a
    // successful call can settle against real usage. Only positive amounts
    // are sent to the atomic reservation.
    counters.push({
      kind,
      key,
      limit,
      amount: Math.max(0, Math.ceil(amount)),
      ttlSeconds,
    });
  };

  add(
    "request",
    getRpmKey(modelId),
    quotaLimit(entry, "rpm"),
    1,
    RPM_TTL_SECONDS,
  );
  add("request", getRpdKey(modelId), quotaLimit(entry, "rpd"), 1, dayTtl);

  add(
    "tokens",
    getTpmKey(modelId),
    quotaLimit(entry, "tpm"),
    estimatedTokens,
    TPM_TTL_SECONDS,
  );
  add("tokens", getTpdKey(modelId), quotaLimit(entry, "tpd"), estimatedTokens, dayTtl);

  if (provider) {
    if (entry.sharedWithProvider.includes("rpm")) {
      add(
        "request",
        getProviderKey("rpm", provider),
        quotaLimit(entry, "rpm"),
        1,
        RPM_TTL_SECONDS,
      );
    }
    if (entry.sharedWithProvider.includes("rpd")) {
      add(
        "request",
        getProviderKey("rpd", provider),
        quotaLimit(entry, "rpd"),
        1,
        dayTtl,
      );
    }
    if (entry.sharedWithProvider.includes("tpm")) {
      add(
        "tokens",
        getProviderKey("tpm", provider),
        quotaLimit(entry, "tpm"),
        estimatedTokens,
        TPM_TTL_SECONDS,
      );
    }
    if (
      entry.sharedWithProvider.includes("tpd") ||
      entry.sharedWithProvider.includes("tpm")
    ) {
      add(
        "tokens",
        getProviderKey("tpd", provider),
        quotaLimit(entry, "tpd"),
        estimatedTokens,
        dayTtl,
      );
    }
  }

  if (entry.limits.neuronsPerMillion) {
    const rates = entry.limits.neuronsPerMillion;
    const amount = Math.ceil(
      (estimatedTokens * Math.max(rates.input, rates.output)) / 1000,
    );
    add(
      "neurons",
      getNeuronKey(provider || "cloudflare"),
      getNeuronPoolOverride(CLOUDFLARE_DAILY_NEURON_POOL) * 1000,
      amount,
      dayTtl,
    );
  }

  return counters;
}
