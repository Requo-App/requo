/** Config file/env reading primitives and the ConfigError type. */
import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

// ---------------------------------------------------------------------------
// Configuration loader
//
// Precedence (highest first):
//   1. inline environment JSON / individual env vars
//   2. mounted configuration file (REQUO_CONFIG_FILE)
//   3. checked-in defaults under config/
//
// Config is resolved and validated once per process and cached. Changes need
// a restart. No secret value is ever read from a config file: providers only
// reference an environment variable by name (`apiKeyEnv`).
// ---------------------------------------------------------------------------

export class ConfigError extends Error {
  override readonly name = "ConfigError";
  readonly issues: string[];

  constructor(message: string, issues: string[] = []) {
    super(issues.length ? `${message}\n  - ${issues.join("\n  - ")}` : message);
    this.issues = issues;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Remove comment keys (`$comment`) recursively so JSONC-style docs stay valid. */
export function stripComments(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripComments);
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (key.startsWith("$")) continue;
    out[key] = stripComments(item);
  }
  return out;
}

export function deepMerge<T>(base: T, override: unknown): T {
  if (!isRecord(override)) return base;
  const result: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [key, value] of Object.entries(override)) {
    if (isRecord(value) && isRecord(result[key])) {
      result[key] = deepMerge(result[key], value);
    } else {
      result[key] = value;
    }
  }
  return result as T;
}

/**
 * Remove unknown keys using the checked-in defaults as a shape. Used only in
 * the documented `REQUO_CONFIG_STRICT=0` escape hatch. Arrays are left intact.
 */
export function stripUnknown(value: unknown, shape: unknown): unknown {
  if (Array.isArray(value) || !isRecord(value)) return value;
  if (!isRecord(shape)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (key.startsWith("$") || !Object.hasOwn(shape, key)) continue;
    out[key] = stripUnknown(item, shape[key]);
  }
  return out;
}

export function readEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

export function readBool(name: string): boolean | undefined {
  const value = readEnv(name)?.toLowerCase();
  if (value === undefined) return undefined;
  if (["1", "true", "yes", "on"].includes(value)) return true;
  if (["0", "false", "no", "off"].includes(value)) return false;
  throw new ConfigError(`${name} must be one of 1/0/true/false.`);
}

export function readJson(name: string): unknown | undefined {
  const raw = readEnv(name);
  if (!raw) return undefined;
  try {
    return stripComments(JSON.parse(raw));
  } catch (error) {
    throw new ConfigError(
      `${name} must be valid JSON: ${error instanceof Error ? error.message : error}`,
    );
  }
}

export function readList(name: string): string[] | undefined {
  const value = readEnv(name);
  if (!value) return undefined;
  if (value.startsWith("[")) {
    const parsed = readJson(name);
    return Array.isArray(parsed) ? parsed.map(String) : undefined;
  }
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function readFileConfig(): Record<string, unknown> {
  const file = readEnv("REQUO_CONFIG_FILE");
  if (!file) return {};
  const resolved = path.isAbsolute(file) ? file : path.resolve(/*turbopackIgnore: true*/ process.cwd(), file);
  let raw: string;
  try {
    raw = readFileSync(resolved, "utf8");
  } catch (error) {
    throw new ConfigError(
      `REQUO_CONFIG_FILE="${file}" could not be read: ${
        error instanceof Error ? error.message : error
      }`,
    );
  }
  try {
    const parsed = stripComments(JSON.parse(raw));
    if (!isRecord(parsed)) {
      throw new ConfigError("REQUO_CONFIG_FILE must contain a JSON object.");
    }
    return parsed;
  } catch (error) {
    if (error instanceof ConfigError) throw error;
    throw new ConfigError(
      `REQUO_CONFIG_FILE="${file}" must be valid JSON: ${
        error instanceof Error ? error.message : error
      }`,
    );
  }
}

