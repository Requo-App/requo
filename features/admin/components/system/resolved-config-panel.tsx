import { DashboardSection } from "@/components/shared/dashboard-layout";
import { getRedactedConfig } from "@/lib/config/load";

/**
 * Read-only summary of resolved deployment configuration. Never renders secret
 * values — the loader reports only whether a referenced key is configured.
 */
export function ResolvedConfigPanel() {
  const config = getRedactedConfig();
  const rows: Array<[string, string]> = [
    ["Deployment mode", String(config.deploymentMode)],
    ["Product", String((config.identity as { productName: string }).productName)],
    ["Legal mode", String((config.identity as { legalMode: string }).legalMode)],
    ["Marketing", String((config.features as { marketing: boolean }).marketing)],
    ["Billing", String((config.features as { billing: boolean }).billing)],
    ["AI", String((config.features as { ai: boolean }).ai)],
    ["Analytics", String((config.features as { analytics: string }).analytics)],
    ["AI providers", String((config.ai as { providers: unknown[] }).providers.length)],
    ["AI models", String((config.ai as { modelCount: number }).modelCount)],
    [
      "Provider keys",
      (config.ai as { providers: Array<{ id: string; apiKeyConfigured: boolean }> })
        .providers.map((p) => `${p.id}:${p.apiKeyConfigured ? "set" : "missing"}`)
        .join(", ") || "none",
    ],
    ["Entitlement policy", String((config.limits as { entitlementPolicy: string }).entitlementPolicy)],
    ["Build fingerprint", String(config.publicBrandFingerprint)],
  ];

  return (
    <DashboardSection
      description="Read-only deployment summary resolved at startup. Changes require a restart. Secrets are never shown."
      title="Resolved configuration"
    >
      <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(([label, value]) => (
          <div className="min-w-0" key={label}>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">
              {label}
            </dt>
            <dd className="truncate text-sm" title={value}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </DashboardSection>
  );
}
