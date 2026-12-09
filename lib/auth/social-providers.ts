import "server-only";

import { getSocialProviders } from "@/lib/config/integrations";
import { env } from "@/lib/env";

export type EnabledSocialProvider = "google";

/**
 * Social providers with both configuration and credentials present. The
 * provider list comes from `AUTH_SOCIAL_PROVIDERS` (or config defaults);
 * credentials stay environment-only.
 */
export function getEnabledSocialProviders(): EnabledSocialProvider[] {
  const configured = getSocialProviders();
  const enabled: EnabledSocialProvider[] = [];
  if (
    configured.includes("google") &&
    env.GOOGLE_CLIENT_ID &&
    env.GOOGLE_CLIENT_SECRET
  ) {
    enabled.push("google");
  }
  return enabled;
}
