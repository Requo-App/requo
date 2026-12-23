import { describe, expect, it } from "vitest";

import {
  getClientOptions,
  getDatabaseSslOption,
  isLocalDatabaseHost,
  resolveMigrationUrl,
  usesPoolerPort,
} from "../../scripts/migrate-db.mjs";

describe("scripts/migrate-db.mjs", () => {
  it.each([
    ["localhost", "localhost"],
    ["127.0.0.1", "127.0.0.1"],
    ["::1", "[::1]"],
    ["[::1]", "[::1]"],
    ["db", "db"],
    ["postgres", "postgres"],
    ["requo-db", "requo-db"],
  ])("treats %s as local (no forced TLS)", (hostname, urlHost) => {
    expect(isLocalDatabaseHost(hostname)).toBe(true);
    expect(getDatabaseSslOption(`postgresql://user:pass@${urlHost}:5432/requo`)).toBe(
      false,
    );
  });

  it("requires TLS by default for remote hostnames", () => {
    expect(
      getDatabaseSslOption(
        "postgresql://user:pass@db.abcdefghijklmnop.supabase.co:5432/postgres",
      ),
    ).toBe("require");
    expect(getClientOptions("postgresql://user:pass@db.example.com:5432/requo").ssl).toBe(
      "require",
    );
  });

  it("leaves an explicit sslmode for postgres.js", () => {
    for (const mode of ["disable", "require", "verify-full"]) {
      const url = `postgresql://user:pass@db.example.com:5432/requo?sslmode=${mode}`;
      expect(getDatabaseSslOption(url)).toBeUndefined();
      expect("ssl" in getClientOptions(url)).toBe(false);
    }
  });

  it("uses plaintext for local URLs and compose service hostnames", () => {
    const options = getClientOptions("postgresql://postgres:postgres@db:5432/requo");
    expect(options.ssl).toBe(false);
    expect(options.max).toBe(1);
  });

  it("prefers DATABASE_MIGRATION_URL and falls back to DATABASE_URL", () => {
    const env = {
      DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:5432/requo",
      DATABASE_MIGRATION_URL: "postgresql://postgres:postgres@db:5432/requo",
    };
    expect(resolveMigrationUrl(env)).toBe(env.DATABASE_MIGRATION_URL);
    expect(resolveMigrationUrl({ DATABASE_URL: env.DATABASE_URL })).toBe(
      env.DATABASE_URL,
    );
  });

  it("requires DATABASE_MIGRATION_URL in strict mode", () => {
    expect(() =>
      resolveMigrationUrl(
        { DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:5432/requo" },
        { strict: true },
      ),
    ).toThrow(/DATABASE_MIGRATION_URL is required/);
  });

  it("rejects missing URLs and pooler port 6543", () => {
    expect(() => resolveMigrationUrl({})).toThrow(/must be set/);
    expect(usesPoolerPort("postgresql://postgres:postgres@db.example.com:6543/requo")).toBe(
      true,
    );
    expect(() =>
      resolveMigrationUrl({
        DATABASE_MIGRATION_URL: "postgresql://postgres:postgres@db.example.com:6543/requo",
      }),
    ).toThrow(/6543/);
  });
});
