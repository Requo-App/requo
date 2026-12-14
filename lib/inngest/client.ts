import { Inngest } from "inngest";

import { InngestObservabilityMiddleware } from "@/lib/observability/inngest";

const appId = process.env.INNGEST_APP_ID?.trim() || "requo";

export const inngest = new Inngest({
  id: appId,
  middleware: [InngestObservabilityMiddleware],
});
