/** Landing analytics preview mock: metric cards and funnel. */
import {
  TrendingUp,
} from "lucide-react";

import { MarketingMockFrame } from "./marketing-mock-frame";

const analyticsMetrics = [
  { label: "Inquiries", value: "24" },
  { label: "Quotes sent", value: "16" },
  { label: "Accepted", value: "11" },
] as const;

const analyticsFunnel = [
  { label: "Inquiries", value: 24, width: "100%" },
  { label: "Quoted", value: 16, width: "67%" },
  { label: "Accepted", value: 11, width: "46%" },
] as const;

export function AnalyticsPreviewMock({ compact }: { compact: boolean }) {
  return (
    <MarketingMockFrame
      action={
        <span className="inline-flex items-center gap-1 text-xs leading-4 font-medium text-muted-foreground">
          <TrendingUp aria-hidden="true" className="size-3.5 shrink-0" />
          Last 30 days
        </span>
      }
      compact={compact}
      flush
      title="Analytics"
    >
      <div className="grid shrink-0 grid-cols-3 divide-x divide-border/60 border-b border-border/60">
        {analyticsMetrics.map((metric) => (
          <div className="min-w-0 px-3 py-2.5" key={metric.label}>
            <p className="truncate text-[0.6875rem] leading-4 font-medium text-muted-foreground">
              {metric.label}
            </p>
            <p className="mt-1.5 text-xl leading-6 font-semibold tracking-tight tabular-nums text-foreground">
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col justify-center gap-2.5 px-4 py-3">
        {analyticsFunnel.map((step) => (
          <div className="flex flex-col gap-1.5" key={step.label}>
            <div className="flex items-center justify-between gap-3">
              <p className="truncate text-xs leading-4 font-medium text-foreground">
                {step.label}
              </p>
              <p className="shrink-0 font-mono text-xs leading-4 font-semibold tabular-nums text-foreground">
                {step.value}
              </p>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-border/60">
              <div
                className="h-full rounded-full bg-primary/80"
                style={{ width: step.width }}
              />
            </div>
          </div>
        ))}
      </div>
    </MarketingMockFrame>
  );
}
