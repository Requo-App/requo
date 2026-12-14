/** Operations tab insight sections: agent funnel, knowledge readiness, email delivery. */
import "server-only";

import { sql } from "drizzle-orm";

import { executeRows } from "@/lib/db/client";
import {
  agentSessions,
  businessKnowledgeFiles,
  knowledgeEntries,
  emailOutbox,
} from "@/lib/db/schema";
import type { PlanTier } from "@/lib/plans/plans";
import { getUsageLimit } from "@/lib/plans/usage-limits";
import type {
  AgentFunnelData,
  EmailDeliveryData,
  KnowledgeData,
} from "@/features/analytics/types";

import { num, rate } from "./queries-shared";

export async function getAgentFunnel(
  businessId: string,
  since: Date,
  until: Date,
): Promise<AgentFunnelData> {
  const [row] = await executeRows<{
    sessions: string | number;
    captured: string | number;
    handoffs: string | number;
    abandoned: string | number;
    active: string | number;
  }>(sql`
    select
      count(*)::int as sessions,
      count(*) filter (where ${agentSessions.inquiryId} is not null)::int as captured,
      count(*) filter (where ${agentSessions.status} = 'human_handoff')::int as handoffs,
      count(*) filter (where ${agentSessions.status} = 'abandoned')::int as abandoned,
      count(*) filter (where ${agentSessions.status} = 'active')::int as active
    from ${agentSessions}
    where ${agentSessions.businessId} = ${businessId}
      and ${agentSessions.createdAt} >= ${since.toISOString()}
      and ${agentSessions.createdAt} < ${until.toISOString()}
  `);

  const sessions = num(row?.sessions);
  return {
    sessions,
    captured: num(row?.captured),
    handoffs: num(row?.handoffs),
    abandoned: num(row?.abandoned),
    active: num(row?.active),
    captureRate: rate(num(row?.captured), sessions),
  };
}

export type ReadinessSnapshot = {
  missingInfoDetected: number;
  readinessBlocked: number;
  readinessCompleted: number;
};

export async function getKnowledgeData(
  businessId: string,
  plan: PlanTier,
  readiness: ReadinessSnapshot,
): Promise<KnowledgeData> {
  const [row] = await executeRows<{
    files: string | number;
    knowledge_entries: string | number;
  }>(sql`
    select
      (select count(*) from ${businessKnowledgeFiles}
        where ${businessKnowledgeFiles.businessId} = ${businessId})::int as files,
      (select count(*) from ${knowledgeEntries}
        where ${knowledgeEntries.businessId} = ${businessId})::int as knowledge_entries
  `);

  return {
    sources: num(row?.files) + num(row?.knowledge_entries),
    limit: getUsageLimit(plan, "knowledgeSourcesPerBusiness"),
    missingInfoDetected: readiness.missingInfoDetected,
    readinessBlocked: readiness.readinessBlocked,
    readinessCompleted: readiness.readinessCompleted,
  };
}

export async function getEmailDelivery(
  businessId: string,
  since: Date,
  until: Date,
): Promise<EmailDeliveryData> {
  const [row] = await executeRows<{
    sent: string | number;
    failed: string | number;
    pending: string | number;
  }>(sql`
    select
      count(*) filter (where ${emailOutbox.status} = 'sent')::int as sent,
      count(*) filter (where ${emailOutbox.status} = 'failed')::int as failed,
      count(*) filter (
        where ${emailOutbox.status} in ('pending', 'sending', 'unknown')
      )::int as pending
    from ${emailOutbox}
    where ${emailOutbox.businessId} = ${businessId}
      and ${emailOutbox.createdAt} >= ${since.toISOString()}
      and ${emailOutbox.createdAt} < ${until.toISOString()}
  `);

  const sent = num(row?.sent);
  const failed = num(row?.failed);

  return {
    sent,
    failed,
    pending: num(row?.pending),
    deliveredRate: rate(sent, sent + failed),
  };
}
