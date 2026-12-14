/**
 * `npm run config:print` - print the fully resolved, redacted configuration
 * for support. Never prints secret values, only whether they are configured.
 */
import { getRedactedConfig } from "../lib/config/load";

console.log(JSON.stringify(getRedactedConfig(), null, 2));
