import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const script = fileURLToPath(
  new URL("../../scripts/release/changelog-section.mjs", import.meta.url),
);

let dir: string | null = null;

afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = null;
});

function runReleaseScript(changelog: string, packageVersion: string, tag: string) {
  dir = mkdtempSync(path.join(tmpdir(), "requo-release-"));
  const changelogPath = path.join(dir, "CHANGELOG.md");
  const packagePath = path.join(dir, "package.json");
  writeFileSync(changelogPath, changelog, "utf8");
  writeFileSync(packagePath, JSON.stringify({ version: packageVersion }), "utf8");
  return spawnSync(
    process.execPath,
    [script, tag, "--changelog", changelogPath, "--package", packagePath],
    { encoding: "utf8" },
  );
}

const changelog = `# Changelog

## [Unreleased]

## [0.2.0] - 2026-12-24

### Added

- A new feature.

### Breaking changes

- Uploads now use PUT.

### Required settings

- Set REQUO_DEPLOYMENT_MODE.

### Changed

- Something changed.

## [0.1.0] - 2026-01-01

### Added

- Old feature.
`;

describe("release changelog section", () => {
  it("hoists required settings and breaking changes above the rest", () => {
    const result = runReleaseScript(changelog, "0.2.0", "v0.2.0");
    expect(result.status).toBe(0);
    const out = result.stdout;
    expect(out).not.toContain("Old feature");
    expect(out).not.toContain("[Unreleased]");
    expect(out).toContain("## Required settings\n\n- Set REQUO_DEPLOYMENT_MODE.");
    expect(out).toContain("## Breaking changes\n\n- Uploads now use PUT.");
    expect(out).toContain("## Changes\n\n### Added\n\n- A new feature.");
    expect(out).toContain("### Changed\n\n- Something changed.");
    expect(out.indexOf("## Required settings")).toBeLessThan(
      out.indexOf("## Breaking changes"),
    );
    expect(out.indexOf("## Breaking changes")).toBeLessThan(
      out.indexOf("## Changes"),
    );
  });

  it("fails when the tag does not match package.json", () => {
    const result = runReleaseScript(changelog, "0.1.0", "v0.2.0");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("does not match release tag");
  });

  it("fails when required settings or breaking changes are missing", () => {
    const incomplete = `# Changelog\n\n## [0.2.0] - 2026-12-24\n\n### Added\n\n- A feature.\n`;
    const result = runReleaseScript(incomplete, "0.2.0", "v0.2.0");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("### Required settings");
    expect(result.stderr).toContain("### Breaking changes");
  });

  it("fails for a missing version section or non-semver tag", () => {
    const missing = runReleaseScript(changelog, "0.2.1", "v0.2.1");
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain('no "## [0.2.1]" section');

    const invalid = runReleaseScript(changelog, "0.2.0", "release-0.2");
    expect(invalid.status).toBe(1);
    expect(invalid.stderr).toContain("semantic versioning");
  });
});
