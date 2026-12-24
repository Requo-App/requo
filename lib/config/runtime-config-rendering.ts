import "server-only";

import { connection } from "next/server";

/**
 * Cloudflare Workers builds prerender from build-time config because OpenNext
 * cannot resume Cache Components postponed state on workerd. Self-hosted
 * builds defer to request time so runtime env/config branding works.
 * `NEXT_CF_BUILD` is inlined for this check by next.config.ts.
 */
const deferToRequest = process.env.NEXT_CF_BUILD !== "1";

export async function deferToRuntimeConfig(): Promise<void> {
  if (deferToRequest) {
    await connection();
  }
}
