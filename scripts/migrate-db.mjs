#!/usr/bin/env node
// Applies the committed Drizzle migrations and the idempotent plain-Postgres
// bootstrap. Uses only production dependencies and Node built-ins so the same
// script runs from a checkout and inside the runtime Docker image.
//
// Connection priority: DATABASE_MIGRATION_URL > DATABASE_URL.
// `--strict` requires DATABASE_MIGRATION_URL (direct Postgres for DDL).
// `--bootstrap-only` stops after the plain-Postgres bootstrap.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseEnv } from "node:util";

import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

// Arbitrary fixed key shared by every migration runner so concurrent containers
// serialize on the same session-level advisory lock.
export const MIGRATION_ADVISORY_LOCK_ID = 20261223;

const MIGRATIONS_FOLDER = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "drizzle",
);

export const BOOTSTRAP_SQL = `
DO $bootstrap$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'CREATE ROLE anon NOLOGIN';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'CREATE ROLE authenticated NOLOGIN';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_tables
    WHERE schemaname = 'storage' AND tablename = 'buckets'
  ) THEN
    EXECUTE 'CREATE SCHEMA IF NOT EXISTS storage';
    EXECUTE $ddl$
      CREATE TABLE storage.buckets (
        id text PRIMARY KEY,
        name text,
        owner uuid,
        created_at timestamptz DEFAULT now(),
        updated_at timestamptz DEFAULT now(),
        public boolean DEFAULT false,
        avif_autodetection boolean DEFAULT false,
        file_size_limit bigint,
        allowed_mime_types text[],
        owner_id text
      )
    $ddl$;
    EXECUTE $dml$
      INSERT INTO storage.buckets (id, name)
      VALUES ('inquiry-attachments', 'inquiry-attachments')
      ON CONFLICT (id) DO NOTHING
    $dml$;
  END IF;
END
$bootstrap$;
`;

export function loadEnvFiles(cwd = process.cwd(), env = process.env) {
  for (const file of [".env.local", ".env"]) {
    const filePath = path.resolve(cwd, file);
    if (!existsSync(filePath)) continue;
    const parsed = parseEnv(readFileSync(filePath, "utf8"));
    for (const [key, value] of Object.entries(parsed)) {
      if (env[key] === undefined) env[key] = value;
    }
  }
}

export function usesPoolerPort(databaseUrl) {
  try {
    return new URL(databaseUrl).port === "6543";
  } catch {
    return false;
  }
}

export function resolveMigrationUrl(env, { strict = false } = {}) {
  const migrationUrl = env.DATABASE_MIGRATION_URL || undefined;
  const runtimeUrl = env.DATABASE_URL || undefined;

  if (strict && !migrationUrl) {
    throw new Error(
      "DATABASE_MIGRATION_URL is required in strict mode.\n" +
        "Use a direct Postgres connection (Supabase port 5432, not 6543 pooler).",
    );
  }

  const databaseUrl = migrationUrl ?? runtimeUrl;

  if (!databaseUrl) {
    throw new Error(
      "DATABASE_MIGRATION_URL or DATABASE_URL must be set before running migrations.",
    );
  }

  if (usesPoolerPort(databaseUrl)) {
    throw new Error(
      "Migration URL points to port 6543 (pooler). Use a direct DB URL for DDL migrations (port 5432).",
    );
  }

  return databaseUrl;
}

// Compose service names such as `db` and `postgres` are single-label hostnames
// on a private container network; only dotted hostnames are treated as remote.
export function isLocalDatabaseHost(hostname) {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    !host.includes(".")
  );
}

// An explicit sslmode in the URL is left for postgres.js to honor. Without it,
// remote hosts require TLS and local/compose hosts stay plaintext.
export function getDatabaseSslOption(databaseUrl) {
  let parsed;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    return "require";
  }
  if (parsed.searchParams.get("sslmode")) {
    return undefined;
  }
  return isLocalDatabaseHost(parsed.hostname) ? false : "require";
}

export function getClientOptions(databaseUrl) {
  const ssl = getDatabaseSslOption(databaseUrl);
  return {
    max: 1,
    connect_timeout: 15,
    ...(ssl === undefined ? {} : { ssl }),
  };
}

export function maskUrl(url) {
  try {
    const parsed = new URL(url);
    parsed.password = "****";
    return parsed.toString();
  } catch {
    return "[invalid url]";
  }
}

async function main() {
  loadEnvFiles();

  const strict = process.argv.includes("--strict");
  const bootstrapOnly = process.argv.includes("--bootstrap-only");
  const databaseUrl = resolveMigrationUrl(process.env, { strict });

  console.log(`Connecting to: ${maskUrl(databaseUrl)}`);

  const client = postgres(databaseUrl, getClientOptions(databaseUrl));
  let lockHeld = false;

  try {
    await client`SELECT pg_advisory_lock(${MIGRATION_ADVISORY_LOCK_ID}::bigint)`;
    lockHeld = true;

    await client.unsafe(BOOTSTRAP_SQL);

    if (bootstrapOnly) {
      console.log("✅ Vanilla Postgres bootstrap complete.");
      return;
    }

    const db = drizzle(client);
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    console.log("✅ Migrations applied successfully.");
  } finally {
    if (lockHeld) {
      await client`SELECT pg_advisory_unlock(${MIGRATION_ADVISORY_LOCK_ID}::bigint)`.catch(
        () => {},
      );
    }
    await client.end();
  }
}

const entryPath = process.argv[1]
  ? pathToFileURL(path.resolve(process.argv[1])).href
  : undefined;

if (entryPath === import.meta.url) {
  main().catch((error) => {
    console.error("❌ Migration failed.");
    console.error(error);
    process.exitCode = 1;
  });
}
