import { connection, NextResponse } from "next/server";

/**
 * Public liveness check for container orchestration and post-deploy probes.
 * Reports only that the app is serving; no build, database, or configuration
 * details. `connection()` keeps it request-time under `cacheComponents`.
 */
export async function GET() {
  await connection();
  return NextResponse.json(
    { status: "ok" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
