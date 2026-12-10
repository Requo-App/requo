/** Operations automation row: automation health and AI impact cards. */

import {
  formatNumber,
  formatPercent,
} from "@/features/analytics/format";

import { AnalyticsCard } from "../primitives/analytics-card";
import {
  AnalyticsRow,
  analyticsCol,
} from "../primitives/analytics-section";
import { BarList, type BarListItem } from "../primitives/bar-list";
import { Stat, StatGrid } from "../primitives/stat";

import type { OperationsSectionProps } from "./operations";

export async function OperationsAutomationRow(props: OperationsSectionProps) {
  const data = await props.dataPromise;
  const { automation, ai } = data;
  const hasAutomation =
    automation.activeSequences > 0 ||
    automation.emailsSent > 0 ||
    automation.quotesWithAttempts > 0 ||
    automation.stopped.length > 0;
  const hasAi = ai.drafted > 0 || ai.aiSent > 0 || ai.manualSent > 0;

  if (!hasAutomation && !hasAi) return null;

  const attemptItems: BarListItem[] = automation.attempts.map((item) => ({
    key: `attempts-${item.label}`,
    label: item.label,
    value: formatNumber(item.count),
    share: item.share,
    meta: item.detail,
  }));

  const stoppedItems: BarListItem[] = automation.stopped.map((item) => ({
    key: `stopped-${item.label}`,
    label: item.label,
    value: formatNumber(item.count),
    share: item.share,
    meta: item.detail,
  }));

  const aiComparison: BarListItem[] = [
    {
      key: "ai-drafted",
      label: "AI-drafted quotes",
      value: formatPercent(ai.aiWinRate),
      share: ai.aiWinRate,
      meta: `${formatNumber(ai.aiAccepted)} won of ${formatNumber(ai.aiSent)} sent`,
    },
    {
      key: "manual",
      label: "Manually written quotes",
      value: formatPercent(ai.manualWinRate),
      share: ai.manualWinRate,
      meta: `${formatNumber(ai.manualAccepted)} won of ${formatNumber(ai.manualSent)} sent`,
    },
  ];

  const readinessItems: BarListItem[] = ai.readiness.map((item) => ({
    key: `readiness-${item.label}`,
    label: item.label,
    value: formatNumber(item.count),
    share: item.share,
    meta: item.detail,
  }));

  return (
    <AnalyticsRow>
      {hasAutomation ? (
        <AnalyticsCard
          className={analyticsCol(hasAi ? 6 : 12)}
          title="Automated follow-ups"
          description="Sequences that chase sent quotes until the customer responds. Attempts shown across all automated quotes."
        >
          <StatGrid columns={3}>
            <Stat
              label="Active sequences"
              value={formatNumber(automation.activeSequences)}
              caption={
                automation.activeLimit === null
                  ? "Unlimited on your plan"
                  : `of ${formatNumber(automation.activeLimit)} allowed by your plan`
              }
            />
            <Stat
              label="Emails sent"
              value={formatNumber(automation.emailsSent)}
              caption={`In ${props.window.label.toLowerCase()}`}
            />
            <Stat
              label="Quotes with attempts"
              value={formatNumber(automation.quotesWithAttempts)}
              caption="Automated quotes with at least one send"
            />
          </StatGrid>

          <div className="flex min-w-0 flex-col gap-5">
            <div className="flex min-w-0 flex-col gap-2">
              <span className="meta-label">Attempts per automated quote</span>
              <BarList
                items={attemptItems}
                emptyLabel="No automated quotes yet."
              />
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <span className="meta-label">Why sequences stopped</span>
              <BarList
                items={stoppedItems}
                emptyLabel="No sequences stopped in this period."
              />
            </div>
          </div>
        </AnalyticsCard>
      ) : null}

      {hasAi ? (
        <AnalyticsCard
          className={analyticsCol(hasAutomation ? 6 : 12)}
          title="AI impact"
          description="Drafted here means the quote started from an AI draft. Win rate is accepted ÷ decided among quotes sent in this period."
        >
          <StatGrid columns={4}>
            <Stat
              label="AI drafts started"
              value={formatNumber(ai.drafted)}
              caption="Quotes created from an AI draft"
            />
            <Stat
              label="Draft → sent"
              value={formatPercent(ai.draftToSentRate)}
              caption="Drafts that made it out the door"
            />
            <Stat
              label="AI share of quotes"
              value={formatPercent(ai.aiShare)}
              caption="AI-drafted ÷ all quotes sent"
            />
            <Stat
              label="Missing-info flags"
              value={formatNumber(ai.missingInfoDetected)}
              caption={`${formatNumber(ai.acknowledged)} acknowledged by your team`}
              valueClassName={
                ai.missingInfoDetected > 0 ? "text-warning-ink" : undefined
              }
            />
          </StatGrid>

          <div className="grid min-w-0 gap-5 @[36rem]:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-2">
              <span className="meta-label">Win rate: AI vs manual</span>
              <BarList items={aiComparison} />
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <span className="meta-label">AI draft readiness</span>
              <BarList
                items={readinessItems}
                emptyLabel="No AI drafts in this period."
              />
            </div>
          </div>
        </AnalyticsCard>
      ) : null}
    </AnalyticsRow>
  );
}

// ---------------------------------------------------------------------------
// Assistant, knowledge, email, workflows
// ---------------------------------------------------------------------------
