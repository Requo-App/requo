"use client";

/** Hero-preview home screen: greeting, KPIs, and priority queue. */

import {
  ArrowRight,
  ArrowUp,
  BellRing,
  Clock,
  FileText,
  Inbox,
  Info,
  Send,
  Target,
  TrendingUp,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { DeltaPill } from "@/components/shared/delta-pill";
import { cn } from "@/lib/utils";

/**
 * The hero preview shows Requo's real product UI, not a generic analytics
 * mock: the home greeting and priority queue, the inquiries table, quotes,
 * follow-ups, and the Assistant. It keeps the measured hero shell (1312px tab
 * strip, 1183x580 window, 12px top radius) while the screens themselves follow
 * the dashboard's sidebar, top bar, stat cards, and status vocabulary.
 */

const kpis = [
  {
    icon: TrendingUp,
    label: "Revenue won",
    value: "$2,650",
    caption: "vs previous 30 days",
    delta: "+$2,650",
    sentiment: "positive" as const,
    direction: "up" as const,
  },
  {
    icon: Send,
    label: "Awaiting reply",
    value: "$7,614",
    caption: "5 open quotes",
  },
  {
    icon: Target,
    label: "Acceptance rate",
    value: "29%",
    caption: "vs previous 30 days",
    delta: "+29 pts",
    sentiment: "positive" as const,
    direction: "up" as const,
  },
  {
    icon: Clock,
    label: "Time to quote",
    value: "1.8d",
    caption: "vs previous 30 d…",
    delta: "27% faster",
    sentiment: "positive" as const,
    direction: "down" as const,
  },
];

const queueRows = [
  {
    icon: BellRing,
    title: "Follow up on viewed quote",
    category: "Follow-up",
    description: "Taylor Nguyen",
    meta: "The customer viewed this quote but has not accepted or rejected it. · Due Nov 24, 2026",
    action: "Follow up",
    tone: "bg-warning/10 text-warning-ink",
  },
  {
    icon: FileText,
    title: "Public quote message length fixture",
    category: "Quote",
    description: "Message Length Customer",
    meta: "Expires Nov 29, 2026",
    action: "Follow up before expiry",
    tone: "bg-success/10 text-success-ink",
  },
  {
    icon: FileText,
    title: "Menu boards quote",
    category: "Quote",
    description: "Jules Flores",
    meta: "Sent Oct 7, 2026",
    action: "Follow up",
    tone: "bg-success/10 text-success-ink",
  },
  {
    icon: Inbox,
    title: "Vehicle decals quote",
    category: "Quote",
    description: "Leo Bennett",
    meta: "Sent Oct 5, 2026",
    action: "Follow up",
    tone: "bg-success/10 text-success-ink",
  },
  {
    icon: Inbox,
    title: "Priya Kim · Project request",
    category: "Inquiry",
    description: "New submission from the public form",
    meta: "Nov 23, 2026",
    action: "Review",
    tone: "bg-info/10 text-info-ink",
  },
];

export function HomeScreen() {
  return (
    <div className="mx-auto w-full max-w-[840px] px-0 pb-4">
      <div className="flex flex-col items-center pt-9 text-center">
        <h1 className="mt-[3px] font-heading text-[23px] font-semibold tracking-tight text-foreground">
          Good morning, Morgan
        </h1>
        <p className="mt-0 text-[11px] text-muted-foreground">
          8 urgent items and 1 new item since your last visit.
        </p>
      </div>

      <div className="mt-[17px] flex h-[78px] items-start rounded-lg border border-border/70 bg-card p-2.5">
        <span className="text-[13px] text-muted-foreground">
          Ask anything about your business
        </span>
        <span className="ml-auto grid size-6.5 place-items-center rounded-md bg-primary text-primary-foreground">
          <ArrowUp aria-hidden="true" className="size-3" />
        </span>
      </div>

      <div className="mt-[52px] flex items-center justify-between">
        <span className="text-[9px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
          Last 30 days
        </span>
        <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
          Full analytics <ArrowRight aria-hidden="true" className="size-3" />
        </span>
      </div>

      <div className="mt-2.5 grid grid-cols-4 gap-3.5">
        {kpis.map((kpi) => (
          <div
            className="flex min-w-0 flex-col rounded-xl border border-border/70 bg-card px-2.5 pb-2 pt-3.5"
            key={kpi.label}
          >
            <div className="flex items-start justify-between">
              <span className="grid size-8 place-items-center rounded-lg bg-muted text-foreground">
                <kpi.icon aria-hidden="true" className="size-4" />
              </span>
              <Info aria-hidden="true" className="size-3.5 text-muted-foreground" />
            </div>
            <p className="mt-2.5 truncate text-[11px] font-medium text-muted-foreground">
              {kpi.label}
            </p>
            <p className="mt-0.5 text-[23px] leading-[25px] font-semibold tracking-tight text-foreground tabular-nums">
              {kpi.value}
            </p>
            <div className="mt-4 flex items-center justify-between gap-1 border-t border-border/60 pt-2.5">
              <span className="min-w-0 truncate text-[9px] text-muted-foreground">
                {kpi.caption}
              </span>
              {kpi.delta ? (
                <DeltaPill
                  className="gap-0.5 py-0 pr-1 pl-0.5 [&>span]:text-[9px] [&>svg]:size-3"
                  delta={kpi.delta}
                  direction={kpi.direction}
                  sentiment={kpi.sentiment}
                />
              ) : null}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-[26px]">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-[13px] leading-4 font-semibold text-foreground">
              Priority queue
            </h2>
            <p className="-mt-[4px] text-[12px] leading-[16px] text-muted-foreground">
              Follow up, finish drafts, and confirm wins.
            </p>
          </div>
          <Badge className="h-5" variant="secondary">
            13
          </Badge>
        </div>
        <div className="mt-4.5 flex items-center gap-1.5">
          {["All 13", "Inquiries 4", "Quotes 8", "Follow-ups 1"].map((chip, index) => (
            <span
              className={cn(
                "inline-flex h-5 items-center rounded-md px-2 text-[10px]",
                index === 0
                  ? "border border-border bg-card font-medium text-foreground"
                  : "text-muted-foreground",
              )}
              key={chip}
            >
              {chip}
            </span>
          ))}
        </div>
        <div className="mt-1 flex flex-col">
          {queueRows.map((row) => {
            const Icon = row.icon;
            const urgent = row.meta.includes("Expires") || row.meta.includes("Due");
            return (
              <div
                className="flex items-center gap-3 border-b border-border/50 py-1"
                key={row.title}
              >
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-lg",
                    row.tone,
                  )}
                >
                  <Icon aria-hidden="true" className="size-3" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[11px] font-semibold text-foreground">
                      {row.title}
                    </span>
                    <Badge
                      className="h-4 rounded border-transparent bg-muted px-1 text-[8px] uppercase"
                      variant="secondary"
                    >
                      {row.category}
                    </Badge>
                  </div>
                  <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                    {row.description}
                    <span className="mx-1 text-muted-foreground/50">·</span>
                    <span className={urgent ? "text-destructive-ink" : undefined}>
                      {row.meta}
                    </span>
                  </p>
                </div>
                <span className="flex shrink-0 items-center gap-1 text-[10px] font-medium text-primary-ink">
                  {row.action}
                  <ArrowRight aria-hidden="true" className="size-3" />
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Inquiries                                                                  */
/* -------------------------------------------------------------------------- */

