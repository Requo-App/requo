/** Individual platform health checks (database, storage, auth, email, AI, billing, cache, jobs, push). */
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";

import { pingRedisRestWithRetry } from "@/lib/admin/redis-health";
import type { AdminHealthCheckResult } from "./health-checks-types";
import {
  getConfiguredAiProviderLabels,
  getConfiguredEmailProviderLabels,
  getEnv,
  isInngestCloudConfigured,
  isInngestDevMode,
  isLocalUrl,
  isPaymongoConfigured,
  isPolarConfigured,
  isPushConfigured,
  maskUrl,
  timed,
} from "./health-checks-env";
export async function checkEnvironment(): Promise<AdminHealthCheckResult> {
  const required = ["DATABASE_URL", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL"];
  const missing = required.filter((key) => !getEnv(key));

  if (missing.length > 0) {
    return {
      name: "Environment variables",
      status: "fail",
      message: `Missing required: ${missing.join(", ")}`,
      hint: "Copy .env.example to .env.local and fill in the required values.",
      category: "core",
    };
  }

  return {
    name: "Environment variables",
    status: "pass",
    message: "Loaded",
    category: "core",
  };
}

export async function checkAdminAccess(): Promise<AdminHealthCheckResult> {
  const databaseUrl = getEnv("DATABASE_URL");
  if (!databaseUrl) {
    return {
      name: "Admin access",
      status: "warn",
      message: "Cannot verify admins without a database connection",
      hint: "Set DATABASE_URL to enable the admin presence check.",
      category: "core",
    };
  }

  const client = postgres(databaseUrl, {
    connect_timeout: 8,
    max: 1,
    prepare: false,
    ssl: isLocalUrl(databaseUrl) ? false : "require",
  });

  try {
    const [rows, duration] = await timed(async () => {
      return await client`select count(*)::int as count from "user" where "role" = 'admin' and "banned" = false`;
    });
    const adminCount = Number(rows?.[0]?.count ?? 0);
    return {
      name: "Admin access",
      status: adminCount > 0 ? "pass" : "fail",
      message:
        adminCount > 0
          ? `${adminCount} admin user(s) in database`
          : "No admin users in database",
      duration,
      hint:
        adminCount > 0
          ? undefined
          : "Run scripts/bootstrap-admin.ts to promote users to admin.",
      category: "core",
    };
  } catch (err) {
    const error = err as Error;
    return {
      name: "Admin access",
      status: "fail",
      message: error.message.split("\n")[0],
      hint: "Check database connectivity.",
      category: "core",
    };
  } finally {
    await client.end();
  }
}

export async function checkDatabase(): Promise<AdminHealthCheckResult> {
  const databaseUrl = getEnv("DATABASE_URL");
  if (!databaseUrl) {
    return {
      name: "Database",
      status: "fail",
      message: "DATABASE_URL not set",
      hint: "Set DATABASE_URL in your environment.",
      category: "core",
    };
  }

  const client = postgres(databaseUrl, {
    connect_timeout: 8,
    max: 1,
    prepare: false,
    ssl: isLocalUrl(databaseUrl) ? false : "require",
  });

  try {
    const [, duration] = await timed(async () => {
      await client`SELECT 1 as health_check`;
    });
    return {
      name: "Database",
      status: "pass",
      message: "Connected",
      duration,
      category: "core",
    };
  } catch (err) {
    const error = err as Error;
    return {
      name: "Database",
      status: "fail",
      message: error.message.split("\n")[0],
      hint: `Check DATABASE_URL (${maskUrl(databaseUrl)}).`,
      category: "core",
    };
  } finally {
    await client.end();
  }
}

export async function checkSupabase(): Promise<AdminHealthCheckResult> {
  const url = getEnv("NEXT_PUBLIC_SUPABASE_URL");
  const key = getEnv("SUPABASE_SERVICE_ROLE_KEY");

  if (!url || !key) {
    return {
      name: "Realtime & storage",
      status: "skip",
      message: "Not used",
      category: "core",
    };
  }

  try {
    const [, duration] = await timed(async () => {
      const client = createClient(url, key, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { error } = await client.storage.listBuckets();
      if (error) throw error;
    });
    return {
      name: "Realtime & storage",
      status: "pass",
      message: "Connected",
      duration,
      category: "core",
    };
  } catch (err) {
    const error = err as Error;
    return {
      name: "Realtime & storage",
      status: "fail",
      message: error.message.split("\n")[0],
      hint: "Check the configured realtime/storage URL and service key.",
      category: "core",
    };
  }
}

export async function checkStorage(): Promise<AdminHealthCheckResult> {
  try {
    const { getObjectStorage } = await import("@/lib/storage");
    const storage = getObjectStorage();
    const [, duration] = await timed(() => storage.ping());

    return {
      name: "Storage",
      status: "pass",
      message: `${storage.driver} available`,
      duration,
      category: "core",
    };
  } catch (err) {
    const error = err as Error;
    return {
      name: "Storage",
      status: "warn",
      message: error.message.split("\n")[0],
      hint: "Check REQUO_STORAGE_DRIVER and its credentials.",
      category: "core",
    };
  }
}

export async function checkBetterAuth(): Promise<AdminHealthCheckResult> {
  const secret = getEnv("BETTER_AUTH_SECRET");
  const url = getEnv("BETTER_AUTH_URL");

  if (!secret || !url) {
    return {
      name: "Better Auth",
      status: "fail",
      message: "BETTER_AUTH_SECRET or BETTER_AUTH_URL not set",
      category: "core",
    };
  }

  if (secret.length < 32) {
    return {
      name: "Better Auth",
      status: "fail",
      message: "BETTER_AUTH_SECRET must be at least 32 characters",
      category: "core",
    };
  }

  return {
    name: "Better Auth",
    status: "pass",
    message: "Configured",
    category: "core",
  };
}

export async function checkEmail(): Promise<AdminHealthCheckResult> {
  const providers = getConfiguredEmailProviderLabels();

  if (providers.length === 0) {
    return {
      name: "Email providers",
      status: "warn",
      message: "No email provider configured",
      hint: "Set RESEND_API_KEY, MAILTRAP_API_TOKEN, or BREVO_API_KEY.",
      category: "email",
    };
  }

  return {
    name: "Email providers",
    status: "pass",
    message: `${providers.join(" → ")} (fallback order)`,
    category: "email",
  };
}

export async function checkAiProviders(): Promise<AdminHealthCheckResult> {
  const providers = getConfiguredAiProviderLabels();

  if (providers.length === 0) {
    return {
      name: "AI providers",
      status: "warn",
      message: "No AI provider configured",
      hint: "Set at least one AI provider API key for AI features.",
      category: "ai",
    };
  }

  return {
    name: "AI providers",
    status: "pass",
    message: `${providers.length} active · ${providers.join(" → ")}`,
    category: "ai",
  };
}

export async function checkBilling(): Promise<AdminHealthCheckResult> {
  const { getBillingDriver } = await import("@/lib/deployment");
  const driver = getBillingDriver();

  if (driver === "none") {
    return {
      name: "Billing",
      status: "pass",
      message: "Not used",
      category: "billing",
    };
  }

  if (driver === "paymongo") {
    return {
      name: "Billing",
      status: isPaymongoConfigured() ? "pass" : "warn",
      message: isPaymongoConfigured() ? "Configured" : "Not configured",
      hint: isPaymongoConfigured()
        ? undefined
        : "Set a valid PAYMONGO_SECRET_KEY and PAYMONGO_WEBHOOK_SECRET.",
      category: "billing",
    };
  }

  if (!getEnv("POLAR_ACCESS_TOKEN")) {
    return {
      name: "Billing",
      status: "warn",
      message: "Not configured",
      hint: "Set POLAR_ACCESS_TOKEN for subscription billing.",
      category: "billing",
    };
  }

  if (!isPolarConfigured()) {
    return {
      name: "Billing",
      status: "warn",
      message: "Partially configured",
      hint: "Set POLAR_WEBHOOK_SECRET and product IDs.",
      category: "billing",
    };
  }

  const server = getEnv("POLAR_SERVER") || "sandbox";
  return {
    name: "Billing",
    status: "pass",
    message: `Ready (${server})`,
    category: "billing",
  };
}

export async function checkRedis(): Promise<AdminHealthCheckResult> {
  const url = getEnv("UPSTASH_REDIS_REST_URL");
  const token = getEnv("UPSTASH_REDIS_REST_TOKEN");

  // `isRedisConfigured` is the single source of truth for this, but it is
  // imported dynamically rather than statically: `scripts/dev-health-check.ts`
  // loads `.env.local` *after* its imports, and a static `@/lib/env` import
  // would evaluate the env schema (and throw on a missing DATABASE_URL) before
  // dotenv has run. The direct read is the fallback for exactly that case.
  let redisConfigured = Boolean(url && token);

  try {
    const { isRedisConfigured } = await import("@/lib/env");
    redisConfigured = isRedisConfigured;
  } catch {
    // Env module not loadable in this context — keep the direct read.
  }

  if (!redisConfigured || !url || !token) {
    return {
      name: "Redis",
      status: "warn",
      message: "Not configured — in-memory fallback",
      hint: "Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. The local services stack (`npm run dev:local`) exposes an Upstash-compatible proxy at http://127.0.0.1:8079. Caches fall back to per-instance memory, so on serverless the 24h embedding cache never hits and identical text re-embeds on every cold start.",
      category: "cache",
    };
  }

  try {
    const [, duration] = await timed(() => pingRedisRestWithRetry(url, token));
    return {
      name: "Redis",
      status: "pass",
      message: "Connected",
      duration,
      category: "cache",
    };
  } catch (err) {
    const error = err as Error;
    const msg =
      error.name === "AbortError"
        ? "Connection timeout"
        : error.message.split("\n")[0];
    return {
      name: "Redis",
      status: "warn",
      message: msg,
      hint: "Falls back to in-memory cache.",
      category: "cache",
    };
  }
}

export async function checkInngest(): Promise<AdminHealthCheckResult> {
  if (isInngestDevMode()) {
    return {
      name: "Inngest",
      status: "pass",
      message: "Dev mode (local server)",
      category: "jobs",
    };
  }

  if (isInngestCloudConfigured()) {
    return {
      name: "Inngest",
      status: "pass",
      message: "Cloud configured",
      category: "jobs",
    };
  }

  return {
    name: "Inngest",
    status: "warn",
    message: "Not configured",
    hint: "Set INNGEST_DEV=1 for local dev or cloud keys for production.",
    category: "jobs",
  };
}

export async function checkPushNotifications(): Promise<AdminHealthCheckResult> {
  if (!isPushConfigured()) {
    return {
      name: "Push notifications",
      status: "warn",
      message: "Not configured",
      hint: "Generate VAPID keys for web push.",
      category: "push",
    };
  }

  return {
    name: "Push notifications",
    status: "pass",
    message: "Configured",
    category: "push",
  };
}
