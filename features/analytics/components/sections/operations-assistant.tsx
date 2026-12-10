/** Operations assistant row: AI usage and agent funnel cards. */
import Link from "next/link";

import {
  formatNumber,
  formatPercent,
} from "@/features/analytics/format";
import type {
  AnalyticsFunnelStep,
  AnalyticsUsageMeter,
} from "@/features/analytics/types";
import {
  getBusinessAiSettingsPath,
  getBusinessAssistantPath,
} from "@/features/businesses/routes";

import { AnalyticsCard } from "../primitives/analytics-card";
import {
  AnalyticsRow,
  analyticsCol,
} from "../primitives/analytics-section";
import { Funnel } from "../primitives/funnel";
import { Stat, StatGrid } from "../primitives/stat";
import { UsageMeter } from "../primitives/usage-meter";

import type { OperationsSectionProps } from "./operations";

export async function OperationsAssistantRow(props: OperationsSectionProps) {
  const data = await props.dataPromise;
  const { agent, knowledge } = data;
  const hasAgent = agent.sessions > 0;
  const hasKnowledge = data.hasData || knowledge.sources > 0;

  if (!hasAgent && !hasKnowledge) return null;

  const steps: AnalyticsFunnelStep[] = [
    {
      key: "sessions",
      label: "Conversations started",
      count: agent.sessions,
      href: null,
    },
    {
      key: "captured",
      label: "Became inquiries",
      count: agent.captured,
      href: null,
    },
  ];

  const meter: AnalyticsUsageMeter = {
    key: "knowledge",
    label: "Knowledge sources",
    used: knowledge.sources,
    limit: knowledge.limit,
    unit: "sources",
    hint: "Files and entries the assistant can cite when drafting.",
    href: null,
    upgradeFeature: null,
  };

  return (
    <AnalyticsRow>
      {hasAgent ? (
        <AnalyticsCard
          className={analyticsCol(hasKnowledge ? 6 : 12)}
          title="Public assistant"
          description="Conversations the public assistant handled in this period."
          action={
            <Link
              href={getBusinessAssistantPath(props.businessSlug)}
              className="text-sm font-medium text-primary-ink outline-none transition-colors hover:text-primary-ink/80 focus-visible:ring-2 focus-visible:ring-ring"
            >
              Open assistant
            </Link>
          }
        >
          <Funnel
            steps={steps}
            ariaLabel={`Assistant funnel for ${props.window.label}`}
          />
          <StatGrid columns={2}>
            <Stat
              label="Capture rate"
              value={formatPercent(agent.captureRate)}
              caption="Conversations that became inquiries"
            />
            <Stat
              label="Handed to a person"
              value={formatNumber(agent.handoffs)}
              caption="Handed off mid-conversation"
            />
            <Stat
              label="Abandoned"
              value={formatNumber(agent.abandoned)}
              caption="Left before an inquiry was captured"
            />
            <Stat
              label="Active now"
              value={formatNumber(agent.active)}
              caption="Still in progress"
            />
          </StatGrid>
        </AnalyticsCard>
      ) : null}

      {hasKnowledge ? (
        <AnalyticsCard
          className={analyticsCol(hasAgent ? 6 : 12)}
          title="Knowledge and readiness"
          description="What the assistant knows, and how often drafts were blocked until a person confirmed details."
          action={
            <Link
              href={getBusinessAiSettingsPath(props.businessSlug)}
              className="text-sm font-medium text-primary-ink outline-none transition-colors hover:text-primary-ink/80 focus-visible:ring-2 focus-visible:ring-ring"
            >
              Manage knowledge
            </Link>
          }
        >
          <UsageMeter meter={meter} />
          <StatGrid columns={3}>
            <Stat
              label="Missing info detected"
              value={formatNumber(knowledge.missingInfoDetected)}
              caption="Drafts flagged with gaps"
              valueClassName={
                knowledge.missingInfoDetected > 0 ? "text-warning-ink" : undefined
              }
            />
            <Stat
              label="Readiness blocks"
              value={formatNumber(knowledge.readinessBlocked)}
              caption="Awaiting confirmation before sending"
              valueClassName={
                knowledge.readinessBlocked > 0 ? "text-warning-ink" : undefined
              }
            />
            <Stat
              label="Confirmed"
              value={formatNumber(knowledge.readinessCompleted)}
              caption="Acknowledgements in this period"
              valueClassName="text-success-ink"
            />
          </StatGrid>
        </AnalyticsCard>
      ) : null}
    </AnalyticsRow>
  );
}
