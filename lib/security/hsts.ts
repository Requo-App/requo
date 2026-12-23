import { parseDeploymentMode } from "@/lib/deployment-mode";

export const strictTransportSecurityHeaderName = "Strict-Transport-Security";

const hstsMaxAge = "max-age=63072000";
const hstsStrict = `${hstsMaxAge}; includeSubDomains; preload`;

export function resolveStrictTransportSecurityHeader(input: {
  isProduction: boolean;
  selfHosted: boolean;
  includeSubdomains?: boolean;
}): string | null {
  if (!input.isProduction) {
    return null;
  }

  if (!input.selfHosted || input.includeSubdomains) {
    return hstsStrict;
  }

  return hstsMaxAge;
}

function isEnabled(value: string | undefined): boolean {
  const normalized = value?.trim().toLowerCase();
  return normalized === "1" || normalized === "true";
}

/** Build HSTS from runtime environment so one image serves Cloud and self-hosted. */
export function getStrictTransportSecurityHeader(
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const deploymentMode = parseDeploymentMode(env.REQUO_DEPLOYMENT_MODE);

  return resolveStrictTransportSecurityHeader({
    isProduction: env.NODE_ENV === "production",
    selfHosted: deploymentMode === "self-hosted",
    includeSubdomains: isEnabled(env.REQUO_HSTS_INCLUDE_SUBDOMAINS),
  });
}
