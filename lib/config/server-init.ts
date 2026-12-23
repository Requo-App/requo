import "server-only";

import { getLimits } from "./limits";
import { setPublicSettings } from "./public";
import { getRuntimePublicSettings } from "./public-server";
import { setUsageLimits } from "@/lib/plans/usage-limits-store";

/**
 * Seed the client-safe runtime stores on the server. Called from the root
 * layout so every server render sees configured values. Client renders get the
 * same values via PlanLimitsProvider and PublicSettingsProvider.
 */
export function initializeServerConfig(): void {
  setUsageLimits(getLimits().tiers);
  setPublicSettings(getRuntimePublicSettings());
}
