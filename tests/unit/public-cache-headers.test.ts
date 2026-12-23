import { describe, expect, it } from "vitest";

import nextConfig from "@/next.config";

describe("shared cache headers", () => {
  it("keeps customer quote pages out of shared caches", async () => {
    const config = await nextConfig();
    const rules = (await config.headers?.()) ?? [];
    const quoteRule = rules.find((rule) => rule.source === "/quote/:path*");

    expect(quoteRule).toBeDefined();
    const cacheControl = quoteRule?.headers.find(
      (header) => header.key.toLowerCase() === "cache-control",
    )?.value;

    expect(cacheControl).toContain("private");
    expect(cacheControl).toContain("no-store");
    expect(cacheControl).not.toContain("public");
    expect(cacheControl).not.toContain("s-maxage");
  });
});
