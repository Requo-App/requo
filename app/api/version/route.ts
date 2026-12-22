import { connection, NextResponse } from "next/server";

import { getBuildId } from "@/lib/build-id";

/**
 * Reports the running build id so open tabs can detect that a deploy
 * replaced the server under them (see BuildWatchdog). Public and
 * uncached by design. `connection()` opts into dynamic rendering
 * (segment-level `dynamic` config is incompatible with
 * cacheComponents).
 */
export async function GET() {
  await connection();
  return NextResponse.json(
    { buildId: getBuildId() ?? "dev" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
