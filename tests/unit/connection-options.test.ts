import { describe, expect, it } from "vitest";

import { getDatabaseConnectionOptions } from "@/lib/db/connection-options";

describe("getDatabaseConnectionOptions", () => {
  it("uses pooler limits for Supabase pooler hosts and ports", () => {
    expect(
      getDatabaseConnectionOptions(
        "postgresql://user:pass@aws-0-us-east-1.pooler.supabase.com:5432/db",
      ).max,
    ).toBe(5);
    expect(
      getDatabaseConnectionOptions(
        "postgresql://user:pass@db.example.com:6543/db",
      ).max,
    ).toBe(5);
  });

  it("does not treat lookalike hostnames as Supabase poolers", () => {
    expect(
      getDatabaseConnectionOptions(
        "postgresql://user:pass@pooler.supabase.com.evil.example:5432/db",
      ).max,
    ).toBe(10);
    expect(
      getDatabaseConnectionOptions(
        "postgresql://user:pass@notpooler.supabase.com:5432/db",
      ).max,
    ).toBe(10);
  });
});
