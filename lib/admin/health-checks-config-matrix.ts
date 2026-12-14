/** Admin configuration matrix rows (integration configured-or-not). */

import { parseDeploymentMode } from "@/lib/deployment-mode";
import type { AdminConfigMatrixRow } from "./health-checks-types";
import {
  getConfiguredAiProviderLabels,
  getConfiguredEmailProviderLabels,
  getEnv,
  isEmailConfigured,
  isInngestCloudConfigured,
  isInngestDevMode,
  isPaymongoConfigured,
  isPolarConfigured,
  isPushConfigured,
} from "./health-checks-env";
export function getAdminConfigMatrix(): AdminConfigMatrixRow[] {
  const aiProviders = getConfiguredAiProviderLabels();
  const emailProviders = getConfiguredEmailProviderLabels();
  const selfHosted = parseDeploymentMode(process.env.REQUO_DEPLOYMENT_MODE) === "self-hosted";
  const storageDriver =
    process.env.REQUO_STORAGE_DRIVER?.trim() ||
    (getEnv("NEXT_PUBLIC_SUPABASE_URL") ? "supabase" : "local");
  const billingDriver =
    process.env.REQUO_BILLING_DRIVER?.trim() ||
    (selfHosted ? "none" : "polar");

  return [
    {
      integration: "Database",
      configured: Boolean(getEnv("DATABASE_URL")),
      notes: "PostgreSQL via DATABASE_URL",
    },
    {
      integration: "Better Auth",
      configured: Boolean(getEnv("BETTER_AUTH_SECRET") && getEnv("BETTER_AUTH_URL")),
      notes: "Session and admin JWT signing",
    },
    {
      integration: "Realtime",
      configured: Boolean(
        getEnv("NEXT_PUBLIC_SUPABASE_URL") && getEnv("SUPABASE_SERVICE_ROLE_KEY"),
      ),
      notes: "Optional realtime provider",
    },
    {
      integration: "Object storage",
      configured:
        storageDriver === "supabase"
          ? Boolean(
              getEnv("NEXT_PUBLIC_SUPABASE_URL") &&
                getEnv("SUPABASE_SERVICE_ROLE_KEY"),
            )
          : storageDriver === "s3"
            ? Boolean(
                getEnv("S3_BUCKET") &&
                  getEnv("S3_ACCESS_KEY_ID") &&
                  getEnv("S3_SECRET_ACCESS_KEY"),
              )
            : true,
      notes: `${storageDriver} driver`,
    },
    {
      integration: "Email",
      configured: isEmailConfigured(),
      notes: emailProviders.length
        ? emailProviders.join(" → ")
        : "No provider configured",
    },
    {
      integration: "AI",
      configured: aiProviders.length > 0,
      notes: aiProviders.length
        ? `${aiProviders.length} providers · ${aiProviders.join(" → ")}`
        : "No provider configured",
    },
    {
      integration: "Inngest",
      configured: isInngestDevMode() || isInngestCloudConfigured(),
      notes: isInngestDevMode()
        ? "Dev mode"
        : isInngestCloudConfigured()
          ? "Cloud"
          : "Not configured",
    },
    {
      integration: "Redis cache",
      configured: Boolean(
        getEnv("UPSTASH_REDIS_REST_URL") && getEnv("UPSTASH_REDIS_REST_TOKEN"),
      ),
      notes: "Optional remote cache · AI cache layer · embedding cache",
    },
    {
      integration: "Billing",
      configured:
        billingDriver === "none" ||
        (billingDriver === "polar"
          ? isPolarConfigured()
          : isPaymongoConfigured()),
      notes:
        billingDriver === "none"
          ? "Not used"
          : billingDriver === "polar"
            ? `${getEnv("POLAR_ACCESS_TOKEN") ? "Provider configured" : "Provider not configured"}${getEnv("POLAR_ACCESS_TOKEN") ? ` · ${getEnv("POLAR_SERVER") || "sandbox"}` : ""}`
            : isPaymongoConfigured()
              ? "Provider configured"
              : "Provider not configured",
    },
    {
      integration: "Push (VAPID)",
      configured: isPushConfigured(),
      notes: isPushConfigured() ? "Web push enabled" : "Not configured",
    },
    {
      integration: "Admin access",
      configured: Boolean(getEnv("ADMIN_EMAILS")),
      notes: "DB role-based (user.role = admin). Admin emails are bootstrap-only.",
    },
  ];
}

