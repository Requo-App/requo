/**
 * `npm run config:check` - validate configuration without starting Next.js.
 * Prints a redacted summary so secrets never reach logs or CI output.
 */
import { getRedactedConfig, getPublicBrandFingerprint } from "../lib/config/load";

function main() {
  const config = getRedactedConfig();
  console.log("Configuration is valid.");
  console.log(JSON.stringify(config, null, 2));
  console.log(`Public brand fingerprint: ${getPublicBrandFingerprint()}`);
}

try {
  main();
} catch (error) {
  console.error(
    error instanceof Error ? error.message : String(error),
  );
  process.exitCode = 1;
}
