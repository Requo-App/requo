import "server-only";

import { getConfig } from "./load";

export function getSocialProviders(): string[] {
  return [...getConfig().integrations.oauth.providers];
}

