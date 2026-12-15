/** Shared mutation types for business mutations. */
import "server-only";

import { db } from "@/lib/db/client";

export type DatabaseTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
