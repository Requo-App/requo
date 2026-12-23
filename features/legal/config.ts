import {
  getPublicSettings,
  type PublicLegalConfig,
} from "@/lib/config/public";

/**
 * Client-safe runtime legal/brand identity. Server renders seed the store via
 * `initializeServerConfig()`; browser renders receive it from
 * `PublicSettingsProvider` (plus the root inline bootstrap script for error
 * boundaries). No environment variables are read directly here.
 */
export type LegalConfig = PublicLegalConfig;

export function getLegalConfig(): LegalConfig {
  return getPublicSettings().legal;
}
