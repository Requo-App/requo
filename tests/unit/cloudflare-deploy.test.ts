import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

describe("Cloudflare deploy wiring", () => {
  it("populates the static assets cache before deploying the Worker", () => {
    const pkg = JSON.parse(
      readFileSync(path.join(process.cwd(), "package.json"), "utf8"),
    ) as { scripts: Record<string, string> };
    const script = pkg.scripts["deploy:cloudflare"] ?? "";
    const populate = script.indexOf(
      "opennextjs-cloudflare populateCache remote",
    );
    const deploy = script.indexOf("wrangler deploy");

    expect(populate).toBeGreaterThan(-1);
    expect(deploy).toBeGreaterThan(populate);
  });
});
