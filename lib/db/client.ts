import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/postgres-js";
import type { SQL } from "drizzle-orm";
import postgres from "postgres";
import { cache } from "react";

import { env } from "@/lib/env";
import {
  getDatabaseConnectionOptions,
  getHyperdriveConnectionOptions,
} from "@/lib/db/connection-options";
import * as schema from "@/lib/db/schema";

type Db = ReturnType<typeof drizzle<typeof schema>>;

/**
 * Workers cannot open raw TCP sockets to arbitrary hosts, so postgres-js can
 * only reach the database through the Hyperdrive binding there. The
 * Cloudflare adapter is a devDependency whose context getter throws outside
 * a Worker request, so resolve defensively and fall back to DATABASE_URL on
 * Node hosts (Vercel, self-hosted Docker, scripts, tests).
 */
function resolveDatabaseConnection(): { url: string; viaHyperdrive: boolean } {
  try {
    const hyperdrive = (
      getCloudflareContext().env as {
        HYPERDRIVE?: { connectionString?: string };
      }
    ).HYPERDRIVE;

    if (hyperdrive?.connectionString) {
      return { url: hyperdrive.connectionString, viaHyperdrive: true };
    }
  } catch {
    // Not inside a Worker request (build, Node server, script): direct URL.
  }

  return { url: env.DATABASE_URL, viaHyperdrive: false };
}

/**
 * One postgres-js client per request, per the OpenNext DB guide: pooled
 * connections must not be reused across Worker requests. React `cache()`
 * memoizes within a request on Next.js and simply creates a fresh client
 * per call outside one (scripts), which is also correct there.
 */
const getConnection = cache((): postgres.Sql => {
  const { url, viaHyperdrive } = resolveDatabaseConnection();
  return postgres(
    url,
    viaHyperdrive
      ? getHyperdriveConnectionOptions()
      : getDatabaseConnectionOptions(url),
  );
});

export const getDb = cache((): Db => drizzle(getConnection(), { schema }));

function forwardTo<T extends object>(resolve: () => T): T {
  return new Proxy(function () {} as unknown as T, {
    get(_target, property) {
      const client = resolve();
      const value = Reflect.get(client, property, client);
      return typeof value === "function" ? value.bind(client) : value;
    },
    apply(_target, _thisArg, args) {
      const client = resolve() as unknown as (...a: unknown[]) => unknown;
      return client(...args);
    },
  });
}

/**
 * Compatibility for existing `db` import sites: forwards every operation to
 * the current request's `getDb()` client, so callers keep working while the
 * underlying connection is per-request as the DB guide requires.
 */
export const db: Db = forwardTo(getDb);

export const dbConnection: postgres.Sql = forwardTo(getConnection);

/**
 * Runs raw SQL via `db.execute` and always returns the result rows as an
 * array, regardless of the underlying driver (postgres-js returns the rows
 * array directly; node-postgres returns a QueryResult with a `rows` property).
 */
export async function executeRows<T extends Record<string, unknown>>(query: SQL): Promise<T[]> {
  const result = (await db.execute<T>(query)) as T[] | { rows: T[] };
  return Array.isArray(result) ? result : result.rows;
}
