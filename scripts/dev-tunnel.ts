/**
 * Starts the optional ngrok tunnel used by `npm run dev:tunnel`.
 *
 * Loads `.env.local` first so NGROK_AUTHTOKEN and NGROK_DOMAIN can live beside
 * the rest of the development config.
 */
import { forward } from "@ngrok/ngrok";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

function normalizeDomain(value: string | undefined): string | null {
  const domain = value?.trim();
  if (!domain) return null;

  return domain
    .replace(/^https?:\/\//i, "")
    .split("/")[0]
    .replace(/\/+$/, "");
}

async function main(): Promise<void> {
  const port = process.env.PORT?.trim() || "3000";
  const authtoken = process.env.NGROK_AUTHTOKEN?.trim();
  const domain = normalizeDomain(process.env.NGROK_DOMAIN);

  if (!authtoken) {
    console.error("[ngrok] NGROK_AUTHTOKEN is required. Set it in .env.local.");
    process.exit(1);
  }

  try {
    const listener = await forward({
      addr: port,
      authtoken,
      ...(domain ? { domain } : {}),
    });

    const url = listener.url();
    console.log(`[ngrok] Tunnel ready at ${url}`);
    if (url) {
      console.log(`[ngrok] Webhook: ${url}/api/billing/polar/webhook`);
    }

    process.stdin.resume();

    let closing = false;
    for (const signal of ["SIGINT", "SIGTERM"] as const) {
      process.on(signal, () => {
        if (closing) return;
        closing = true;
        void listener.close().finally(() => process.exit(0));
      });
    }
  } catch (error) {
    console.error(
      "[ngrok] Failed to start:",
      error instanceof Error ? error.message : String(error),
    );
    process.exit(1);
  }
}

void main();
