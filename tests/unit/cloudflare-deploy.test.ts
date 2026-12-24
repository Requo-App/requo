import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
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

  it("disables OpenNext server bundle minification during the build command", () => {
    const npmrc = readFileSync(path.join(process.cwd(), ".npmrc"), "utf8");
    expect(npmrc).toContain(
      "node-options=--require ./scripts/opennext-no-minify.cjs",
    );

    const preload = path.join(
      process.cwd(),
      "scripts/opennext-no-minify.cjs",
    );
    const dir = mkdtempSync(path.join(tmpdir(), "opennext-no-minify-"));
    const env = { ...process.env };
    delete env.NODE_OPTIONS;
    try {
      const cli = path.join(
        dir,
        "node_modules/@opennextjs/cloudflare/dist/cli/index.js",
      );
      mkdirSync(path.dirname(cli), { recursive: true });
      writeFileSync(cli, "console.log(JSON.stringify(process.argv.slice(2)));");
      const run = (args: string[]) => {
        const result = spawnSync(
          process.execPath,
          ["--require", preload, cli, ...args],
          { encoding: "utf8", env },
        );
        expect(result.status).toBe(0);
        return JSON.parse(result.stdout) as string[];
      };

      expect(run(["build", "--skipNextBuild"])).toEqual([
        "build",
        "--noMinify",
        "--skipNextBuild",
      ]);
      expect(run(["build", "--noMinify"])).toEqual(["build", "--noMinify"]);
      expect(run(["populateCache", "remote"])).toEqual([
        "populateCache",
        "remote",
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
