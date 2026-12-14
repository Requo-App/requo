import "server-only";

import { getConfig } from "./load";
import type { FeaturesConfig } from "./schema";

export function getFeatures(): FeaturesConfig {
  return getConfig().features;
}

export function isMarketingEnabled(): boolean {
  return getFeatures().marketing;
}

export function isImporterExtractionEnabled(): boolean {
  return getFeatures().importerExtraction;
}

export function getAnalyticsIntegration(): FeaturesConfig["analytics"] {
  return getFeatures().analytics;
}
