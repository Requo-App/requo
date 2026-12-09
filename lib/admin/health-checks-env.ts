/** Environment access, URL masking, and provider-configuration predicates for health checks. */

import { getAiProviders, isAiProviderConfigured } from "@/lib/config/ai";
export function getEnv(key: string): string | undefined {
  const val = process.env[key];
  return val && val.trim() !== "" ? val.trim() : undefined;
}

export function maskUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.password) parsed.password = "****";
    return parsed.toString();
  } catch {
    return "[invalid url]";
  }
}

export async function timed<T>(fn: () => Promise<T>): Promise<[T, number]> {
  const start = performance.now();
  const result = await fn();
  return [result, Math.round(performance.now() - start)];
}

export function isLocalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (["localhost", "127.0.0.1", "::1"].includes(parsed.hostname)) {
      return true;
    }
    // Honor the standard Postgres opt-out so containerized local setups
    // (e.g. Docker reaching the Supabase stack by container hostname) can
    // use plaintext without tripping the require-TLS default below.
    // Production pooler URLs never carry this flag, so their behavior is
    // unchanged.
    return parsed.searchParams.get("sslmode") === "disable";
  } catch {
    return false;
  }
}

export function hasEmailSenderConfigured(): boolean {
  return Boolean(
    getEnv("EMAIL_FROM_DEFAULT") ||
      getEnv("EMAIL_FROM_NOTIFICATIONS") ||
      getEnv("EMAIL_FROM_SYSTEM") ||
      getEnv("EMAIL_FROM_QUOTES") ||
      getEnv("EMAIL_FROM_SUPPORT") ||
      getEnv("RESEND_FROM_EMAIL") ||
      getEnv("EMAIL_DOMAIN"),
  );
}

export function isResendConfigured(): boolean {
  return Boolean(getEnv("RESEND_API_KEY") && hasEmailSenderConfigured());
}

export function isMailtrapConfigured(): boolean {
  return Boolean(getEnv("MAILTRAP_API_TOKEN") && hasEmailSenderConfigured());
}

export function isBrevoConfigured(): boolean {
  return Boolean(getEnv("BREVO_API_KEY") && hasEmailSenderConfigured());
}

export function isSmtpConfigured(): boolean {
  return Boolean(
    getEnv("SMTP_HOST") && getEnv("SMTP_PORT") && hasEmailSenderConfigured(),
  );
}

export function isEmailConfigured(): boolean {
  return (
    isResendConfigured() ||
    isMailtrapConfigured() ||
    isBrevoConfigured() ||
    isSmtpConfigured()
  );
}

export function isPolarConfigured(): boolean {
  return Boolean(
    getEnv("POLAR_ACCESS_TOKEN") &&
      getEnv("POLAR_WEBHOOK_SECRET") &&
      (getEnv("POLAR_PRO_PRODUCT_ID") ||
        getEnv("POLAR_BUSINESS_PRODUCT_ID") ||
        getEnv("POLAR_PRO_YEARLY_PRODUCT_ID") ||
        getEnv("POLAR_BUSINESS_YEARLY_PRODUCT_ID")),
  );
}

export function isPaymongoConfigured(): boolean {
  const key = getEnv("PAYMONGO_SECRET_KEY");

  return Boolean(
    key &&
      getEnv("PAYMONGO_WEBHOOK_SECRET") &&
      (key.startsWith("sk_test_") || key.startsWith("sk_live_")),
  );
}

export function isInngestDevMode(): boolean {
  const value = getEnv("INNGEST_DEV");
  return value === "1" || value === "true";
}

export function isInngestCloudConfigured(): boolean {
  return Boolean(getEnv("INNGEST_EVENT_KEY") && getEnv("INNGEST_SIGNING_KEY"));
}

export function isPushConfigured(): boolean {
  return Boolean(
    getEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY") && getEnv("VAPID_PRIVATE_KEY"),
  );
}

export function getConfiguredAiProviderLabels(): string[] {
  // Derived from resolved configuration: only configured provider IDs and
  // model counts are reported, never vendor marketing names.
  return getAiProviders()
    .filter((provider) => isAiProviderConfigured(provider.id))
    .map((provider) => provider.id);
}

export function getConfiguredEmailProviderLabels(): string[] {
  const providers: string[] = [];
  if (isResendConfigured()) providers.push("Resend");
  if (isMailtrapConfigured()) providers.push("Mailtrap");
  if (isBrevoConfigured()) providers.push("Brevo");
  if (isSmtpConfigured()) providers.push("SMTP");
  return providers;
}
