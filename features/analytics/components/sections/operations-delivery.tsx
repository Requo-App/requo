/** Operations delivery row: email delivery and vertical workflow cards. */

import {
  formatDuration,
  formatMoney,
  formatNumber,
  formatPercent,
} from "@/features/analytics/format";

import { AnalyticsCard } from "../primitives/analytics-card";
import {
  AnalyticsRow,
  analyticsCol,
} from "../primitives/analytics-section";
import { Stat, StatGrid } from "../primitives/stat";

import type { OperationsSectionProps } from "./operations";

export async function OperationsDeliveryRow(props: OperationsSectionProps) {
  const data = await props.dataPromise;
  const { email, verticals, currency } = data;
  const hasEmail = email.sent + email.failed + email.pending > 0;
  const hasVerticals =
    verticals.approvals.requested > 0 ||
    verticals.changeOrders.created > 0 ||
    verticals.schedules.created > 0 ||
    verticals.scope.blocksAdded > 0 ||
    verticals.scope.requiredMissing > 0;

  if (!hasEmail && !hasVerticals) return null;

  return (
    <AnalyticsRow>
      {hasEmail ? (
        <AnalyticsCard
          className={analyticsCol(hasVerticals ? 6 : 12)}
          title="Email delivery"
          description="Outbound emails for this period, including quote sends and automated follow-ups."
        >
          <StatGrid columns={2}>
            <Stat
              label="Sent"
              value={formatNumber(email.sent)}
              caption="Accepted by the mail provider"
              valueClassName="text-success-ink"
            />
            <Stat
              label="Failed"
              value={formatNumber(email.failed)}
              caption="Needs a resend"
              valueClassName={email.failed > 0 ? "text-destructive-ink" : undefined}
            />
            <Stat
              label="Pending"
              value={formatNumber(email.pending)}
              caption="Queued or in flight"
            />
            <Stat
              label="Delivery rate"
              value={formatPercent(email.deliveredRate)}
              caption="Sent ÷ sent + failed"
            />
          </StatGrid>
        </AnalyticsCard>
      ) : null}

      {hasVerticals ? (
        <AnalyticsCard
          className={analyticsCol(hasEmail ? 6 : 12)}
          title="Workflow packs"
          description="Approvals, change orders, payment schedules, and scope checklists — shown when your business uses them."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <VerticalBlock
              title="Approvals"
              description="Customer sign-off on quotes."
              rows={[
                {
                  label: "Requested",
                  value: formatNumber(verticals.approvals.requested),
                },
                {
                  label: "Approved",
                  value: formatNumber(verticals.approvals.approved),
                  tone: "positive",
                },
                {
                  label: "Changes requested",
                  value: formatNumber(verticals.approvals.changesRequested),
                },
                {
                  label: "Expired",
                  value: formatNumber(verticals.approvals.expired),
                },
                {
                  label: "Approval rate",
                  value: formatPercent(verticals.approvals.approvalRate),
                },
                {
                  label: "Avg decision time",
                  value: formatDuration(verticals.approvals.averageDecisionHours),
                },
              ]}
            />
            <VerticalBlock
              title="Change orders"
              description="Scope and price changes after acceptance."
              rows={[
                {
                  label: "Created",
                  value: formatNumber(verticals.changeOrders.created),
                },
                {
                  label: "Approved",
                  value: formatNumber(verticals.changeOrders.approved),
                  tone: "positive",
                },
                {
                  label: "Rejected",
                  value: formatNumber(verticals.changeOrders.rejected),
                },
                {
                  label: "Withdrawn",
                  value: formatNumber(verticals.changeOrders.withdrawn),
                },
                {
                  label: "Approved value",
                  value: formatMoney(
                    verticals.changeOrders.approvedValueInCents,
                    currency,
                  ),
                },
              ]}
            />
            <VerticalBlock
              title="Payment schedules"
              description="Milestone-based payment plans on quotes."
              rows={[
                {
                  label: "Created",
                  value: formatNumber(verticals.schedules.created),
                },
                {
                  label: "Accepted",
                  value: formatNumber(verticals.schedules.accepted),
                  tone: "positive",
                },
                {
                  label: "Adoption rate",
                  value: formatPercent(verticals.schedules.adoptionRate),
                },
                {
                  label: "Upcoming value",
                  value: formatMoney(verticals.schedules.upcomingValueInCents, currency),
                },
              ]}
            />
            <VerticalBlock
              title="Scope checklists"
              description="Required blocks the assistant tracks per quote."
              rows={[
                {
                  label: "Blocks added",
                  value: formatNumber(verticals.scope.blocksAdded),
                },
                {
                  label: "Required missing",
                  value: formatNumber(verticals.scope.requiredMissing),
                  tone:
                    verticals.scope.requiredMissing > 0 ? "warning" : "default",
                },
                {
                  label: "Waivers",
                  value: formatNumber(verticals.scope.waivers),
                },
                {
                  label: "Readiness blocked",
                  value: formatNumber(verticals.scope.readinessBlocked),
                  tone:
                    verticals.scope.readinessBlocked > 0 ? "warning" : "default",
                },
                {
                  label: "Readiness completed",
                  value: formatNumber(verticals.scope.readinessCompleted),
                  tone: "positive",
                },
              ]}
            />
          </div>
        </AnalyticsCard>
      ) : null}
    </AnalyticsRow>
  );
}

function VerticalBlock({
  title,
  description,
  rows,
}: {
  title: string;
  description: string;
  rows: Array<{
    label: string;
    value: string;
    tone?: "default" | "warning" | "positive";
  }>;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-sm font-medium text-foreground">{title}</h3>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <dl className="flex flex-col">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-3 border-b border-border/50 py-2 text-sm last:border-0"
          >
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd
              className={
                row.tone === "warning"
                  ? "font-medium tabular-nums text-warning-ink"
                  : row.tone === "positive"
                    ? "font-medium tabular-nums text-success-ink"
                    : "font-medium tabular-nums text-foreground"
              }
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
