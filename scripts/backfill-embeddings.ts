/**
 * Re-embed knowledge rows whose vector is missing or was produced by a
 * different embedding model/dimensions. Additive and safe to re-run.
 */
import "./load-env";

import { backfillMissingEmbeddings } from "../features/knowledge/jobs/embedding-backfill";

async function main() {
  const summary = await backfillMissingEmbeddings();
  console.log(JSON.stringify(summary, null, 2));
}

void main().catch((error) => {
  console.error("[backfill-embeddings]", error);
  process.exit(1);
});
