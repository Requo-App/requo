import { z } from "zod";

import { getPublicSettingsStore } from "@/lib/config/public";

const emptyToUndefined = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => {
    if (typeof value === "string" && value.trim() === "") {
      return undefined;
    }

    return value;
  }, schema.optional());

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: emptyToUndefined(z.string().url()),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: emptyToUndefined(z.string().min(1)),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: emptyToUndefined(z.string().min(1)),
});

function envValue(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value || undefined;
}

/**
 * Browser-visible Supabase/push settings. The root layout provides runtime
 * values through PublicSettingsProvider; the build-time environment remains a
 * fallback for standalone renders and tests.
 */
export function getPublicEnv() {
  const settings = getPublicSettingsStore();
  const parsed = publicEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: settings
      ? (settings.supabaseUrl ?? undefined)
      : envValue("NEXT_PUBLIC_SUPABASE_URL"),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: settings
      ? settings.supabaseKey || undefined
      : (envValue("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") ??
        envValue("NEXT_PUBLIC_SUPABASE_ANON_KEY")),
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: settings
      ? (settings.vapidPublicKey ?? undefined)
      : envValue("NEXT_PUBLIC_VAPID_PUBLIC_KEY"),
  });

  return {
    NEXT_PUBLIC_SUPABASE_URL: parsed.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: parsed.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: parsed.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
  };
}

export const publicEnv = {
  get NEXT_PUBLIC_SUPABASE_URL() {
    return getPublicEnv().NEXT_PUBLIC_SUPABASE_URL;
  },
  get NEXT_PUBLIC_SUPABASE_ANON_KEY() {
    return getPublicEnv().NEXT_PUBLIC_SUPABASE_ANON_KEY;
  },
  get NEXT_PUBLIC_VAPID_PUBLIC_KEY() {
    return getPublicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  },
};
