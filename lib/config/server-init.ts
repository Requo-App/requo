import "server-only";

import { getLimits } from "./limits";
import { setUsageLimits } from "@/lib/plans/usage-limits-store";

/**
 * Push resolved plan limits into the client-safe store on the server. Import
 * for side effects from the root layout so every server render sees the
 * configured values. Client renders get the same values via PlanLimitsProvider.
 */
export function initializeServerConfig(): void {
  setUsageLimits(getLimits().tiers);
}
