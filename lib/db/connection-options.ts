const dbConnectTimeoutSeconds = 15;
const supabasePoolerHostFragment = "pooler.supabase.com";
const supabasePoolerPort = "6543";

export function getDatabaseConnectionOptions(databaseUrl: string) {
  const isSupabasePooler = isSupabasePoolerDatabaseUrl(databaseUrl);

  return {
    connect_timeout: dbConnectTimeoutSeconds,
    prepare: false,
    max: isSupabasePooler ? 5 : 10,
    // Pin the session timezone to UTC so `current_date` in SQL agrees with
    // the application's `getTodayUtcDateString()`. Without it the two clocks
    // can disagree by a day around midnight, and the derived quote status
    // would not match the stored one.
    connection: { TimeZone: "UTC" },
    ...(isSupabasePooler ? { idle_timeout: 20 } : {}),
  };
}

export function isSupabasePoolerDatabaseUrl(databaseUrl: string) {
  try {
    const url = new URL(databaseUrl);
    const hostname = url.hostname.toLowerCase();

    return (
      hostname === supabasePoolerHostFragment ||
      hostname.endsWith(`.${supabasePoolerHostFragment}`) ||
      url.port === supabasePoolerPort
    );
  } catch {
    return false;
  }
}

/**
 * Options for connections that go through Cloudflare Hyperdrive.
 *
 * Hyperdrive docs are explicit: do NOT set `prepare: false` with Postgres.js
 * through Hyperdrive — transaction pooling cannot reliably discover parameter
 * types that way and queries hang. Prepared statements stay enabled here;
 * the `prepare: false` in getDatabaseConnectionOptions is only for direct
 * connections to Supabase's PgBouncer (transaction mode), which cannot
 * handle prepared statements either. `fetch_types: false` skips the
 * type-discovery round-trip most schemas do not need.
 */
export function getHyperdriveConnectionOptions() {
  return {
    max: 5,
    fetch_types: false,
    connection: { TimeZone: "UTC" },
  };
}
