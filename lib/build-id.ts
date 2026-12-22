import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

let cached: string | null | undefined;

/**
 * The running production build's id (`.next/BUILD_ID`), or null in dev
 * where no build output exists. Cached for the process lifetime: a
 * deploy swaps the whole process, so the value cannot change under us.
 */
export function getBuildId(): string | null {
  if (cached !== undefined) {
    return cached;
  }

  try {
    cached =
      readFileSync(path.join(process.cwd(), ".next", "BUILD_ID"), "utf8").trim() ||
      null;
  } catch {
    cached = null;
  }

  return cached;
}
