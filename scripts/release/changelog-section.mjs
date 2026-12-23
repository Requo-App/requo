#!/usr/bin/env node
// Builds GitHub release notes from the CHANGELOG section matching a release tag.
// Required settings and breaking changes are hoisted to the top and must exist
// in every release section ("None." when there are none).

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SEMVER =
  /^[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function normalizeVersion(tag) {
  const version = tag.startsWith("v") ? tag.slice(1) : tag;
  if (!SEMVER.test(version)) {
    throw new Error(
      `Release tag "${tag}" must follow semantic versioning (vMAJOR.MINOR.PATCH).`,
    );
  }
  return version;
}

function trimLines(lines) {
  const result = [...lines];
  while (result.length > 0 && result[0].trim() === "") result.shift();
  while (result.length > 0 && result[result.length - 1].trim() === "") {
    result.pop();
  }
  return result;
}

function parseSubsections(lines) {
  const preamble = [];
  const sections = [];
  let current = null;
  for (const line of lines) {
    const match = /^###\s+(.+?)\s*$/.exec(line);
    if (match) {
      current = { title: match[1], lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    } else {
      preamble.push(line);
    }
  }
  return {
    preamble: trimLines(preamble),
    sections: sections.map((section) => ({
      title: section.title,
      lines: trimLines(section.lines),
    })),
  };
}

export function buildReleaseNotes(changelog, tag) {
  const version = normalizeVersion(tag);
  const lines = changelog.split(/\r?\n/);
  const heading = new RegExp(
    `^## \\[${escapeRegExp(version)}\\](?:\\s+-\\s+.*)?\\s*$`,
  );
  const start = lines.findIndex((line) => heading.test(line));
  if (start === -1) {
    throw new Error(
      `CHANGELOG.md has no "## [${version}]" section. Add one before tagging ${tag}.`,
    );
  }
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^## \[/.test(lines[index])) {
      end = index;
      break;
    }
  }
  const section = parseSubsections(lines.slice(start + 1, end));
  const find = (title) =>
    section.sections.find((item) => item.title.toLowerCase() === title);
  const required = find("required settings");
  const breaking = find("breaking changes");
  const missing = [
    !required && "### Required settings",
    !breaking && "### Breaking changes",
  ].filter(Boolean);
  if (missing.length > 0) {
    throw new Error(
      `CHANGELOG.md section [${version}] must include ${missing.join(" and ")}.`,
    );
  }
  if (required.lines.length === 0 || breaking.lines.length === 0) {
    throw new Error(
      `CHANGELOG.md section [${version}] cannot leave Required settings or Breaking changes empty. Write "None." when there are none.`,
    );
  }
  const parts = [
    `## Required settings\n\n${required.lines.join("\n")}`,
    `## Breaking changes\n\n${breaking.lines.join("\n")}`,
  ];
  const changeParts = [];
  if (section.preamble.length > 0) changeParts.push(section.preamble.join("\n"));
  for (const item of section.sections) {
    if (item === required || item === breaking) continue;
    changeParts.push(`### ${item.title}\n\n${item.lines.join("\n")}`);
  }
  if (changeParts.length > 0) {
    parts.push(`## Changes\n\n${changeParts.join("\n\n")}`);
  }
  return `${parts.join("\n\n").trim()}\n`;
}

export function validatePackageVersion(packageJsonText, tag) {
  const version = normalizeVersion(tag);
  const pkg = JSON.parse(packageJsonText);
  if (pkg.version !== version) {
    throw new Error(
      `package.json version "${pkg.version ?? "missing"}" does not match release tag "${tag}". Bump package.json and package-lock.json first.`,
    );
  }
  return version;
}

function parseArgs(argv) {
  let changelogPath;
  let packagePath;
  let tag;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--changelog") changelogPath = argv[++index];
    else if (arg === "--package") packagePath = argv[++index];
    else if (!tag) tag = arg;
    else throw new Error(`Unexpected argument "${arg}".`);
  }
  if (!tag) {
    throw new Error(
      "Usage: changelog-section.mjs <tag> [--changelog file] [--package file]",
    );
  }
  return { tag, changelogPath, packagePath };
}

function main() {
  try {
    const args = parseArgs(process.argv.slice(2));
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
    const changelog = readFileSync(
      args.changelogPath ?? path.join(root, "CHANGELOG.md"),
      "utf8",
    );
    const packageJson = readFileSync(
      args.packagePath ?? path.join(root, "package.json"),
      "utf8",
    );
    validatePackageVersion(packageJson, args.tag);
    process.stdout.write(buildReleaseNotes(changelog, args.tag));
  } catch (error) {
    console.error(
      `changelog-section: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main();
}
