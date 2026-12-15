import "server-only";

import { asc, eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { changeOrderLines, changeOrders } from "@/lib/db/schema";

export async function getChangeOrderByApprovalChain(chainId: string) {
  const [co] = await db
    .select()
    .from(changeOrders)
    .where(eq(changeOrders.approvalChainId, chainId))
    .limit(1);

  if (!co) return null;

  const deltas = await db
    .select()
    .from(changeOrderLines)
    .where(eq(changeOrderLines.changeOrderId, co.id))
    .orderBy(asc(changeOrderLines.position));

  return { ...co, deltas };
}

