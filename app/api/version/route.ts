import { NextResponse } from "next/server";

import { getBuildId } from "@/lib/build-id";

export const dynamic = "force-dynamic";

/**
 * Reports the running build id so open tabs can detect that a deploy
 * replaced the server under them (see BuildWatchdog). Public and
 * uncached by design.
 */
export function GET() {
  return NextResponse.json(
    { buildId: getBuildId() ?? "dev" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
