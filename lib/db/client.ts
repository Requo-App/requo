import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/postgres-js";
import type { SQL } from "drizzle-orm";
import postgres from "postgres";

import { env } from "@/lib/env";
import { getDatabaseConnectionOptions } from "@/lib/db/connection-options";
import * as schema from "@/lib/db/schema";

const globalForDb = globalThis as unknown as {
  connection: postgres.Sql | undefined;
  connectionUrl: string | undefined;
  db: ReturnType<typeof drizzle<typeof schema>> | undefined;
};

/**
 * Workers cannot open raw TCP sockets, so postgres-js can only reach the
 * database through the Hyperdrive binding there; a direct DATABASE_URL
 * connection hangs until the runtime cancels the request. The Cloudflare
 * adapter is a devDependency whose context getter throws outside a Worker
 * request, so resolve defensively and fall back to DATABASE_URL on Node
 * hosts (Vercel, self-hosted Docker).
 */
function resolveDatabaseUrl(): string {
  try {
    const hyperdrive = (
      getCloudflareContext().env as {
        HYPERDRIVE?: { connectionString?: string };
      }
    ).HYPERDRIVE;
    return hyperdrive?.connectionString ?? env.DATABASE_URL;
  } catch {
    return env.DATABASE_URL;
  }
}

/**
 * The connection is created lazily, on first use, because this module can be
 * evaluated outside a Worker request context (worker startup), where the
 * Hyperdrive binding is not reachable yet and resolution would fall back to
 * the unreachable TCP URL. Re-resolving on every access keeps the first real
 * query on the Hyperdrive connection string inside the request.
 */
function getConnection(): postgres.Sql {
  const databaseUrl = resolveDatabaseUrl();

  if (
    globalForDb.connection &&
    globalForDb.connectionUrl === databaseUrl
  ) {
    return globalForDb.connection;
  }

  const connection = postgres(
    databaseUrl,
    getDatabaseConnectionOptions(databaseUrl),
  );
  globalForDb.connection = connection;
  globalForDb.connectionUrl = databaseUrl;

  if (env.NODE_ENV === "production") {
    console.info(`[db] postgres host=${new URL(databaseUrl).host}`);
  }

  return connection;
}

const connectionProxy = new Proxy(
  function () {} as unknown as postgres.Sql,
  {
    get(_target, property) {
      const client = getConnection();
      const value = Reflect.get(client, property, client);
      return typeof value === "function" ? value.bind(client) : value;
    },
    apply(_target, _thisArg, args) {
      const client = getConnection() as unknown as (
        ...a: unknown[]
      ) => unknown;
      return client(...args);
    },
  },
);

export const dbConnection = connectionProxy;

export const db = drizzle(connectionProxy, { schema });

/**
 * Runs raw SQL via `db.execute` and always returns the result rows as an
 * array, regardless of the underlying driver (postgres-js returns the rows
 * array directly; node-postgres returns a QueryResult with a `rows` property).
 */
export async function executeRows<T extends Record<string, unknown>>(query: SQL): Promise<T[]> {
  const result = (await db.execute<T>(query)) as T[] | { rows: T[] };
  return Array.isArray(result) ? result : result.rows;
}
