"use client";

/** Hero-preview quotes screen. */

import {
  Download,
  Plus,
  Sparkles,
} from "lucide-react";

import { StatusBadge } from "@/components/shared/status-badge";

/**
 * The hero preview shows Requo's real product UI, not a generic analytics
 * mock: the home greeting and priority queue, the inquiries table, quotes,
 * follow-ups, and the Assistant. It keeps the measured hero shell (1312px tab
 * strip, 1183x580 window, 12px top radius) while the screens themselves follow
 * the dashboard's sidebar, top bar, stat cards, and status vocabulary.
 */

import { ToolButton, Toolbar } from "./marketing-hero-preview-chrome";
const quotes = [
  { id: "Q-2002", title: "Office wayfinding quote", customer: "Priya Kim", email: "priya.kim@example.com", amount: "$4,682.14", status: "Expired", tone: "danger" as const, valid: "Nov 18, 2026" },
  { id: "Q-E2E-MESSAGE-LENGTH", title: "Public quote message length fixture", customer: "Message Length Customer", email: "message-length@example.com", amount: "$0.00", status: "Sent", tone: "info" as const, valid: "Nov 29, 2026", flag: "Expiring soon" },
  { id: "Q-2005", title: "Menu boards quote", customer: "Diego Kim", email: "diego.kim@example.com", amount: "$1,380.68", status: "Draft", tone: "warning" as const, valid: "Dec 13, 2026" },
  { id: "Q-SMOKE-1002", title: "Foundry Labs booth kit", customer: "Taylor Nguyen", email: "taylor@example.com", amount: "$2,300.00", status: "Sent", tone: "info" as const, valid: "Dec 24, 2026", flag: "Viewed, no response" },
  { id: "Q-SMOKE-1003", title: "Luma Coffee counter signage package", customer: "Alex Morgan", email: "alex.morgan@example.com", amount: "$900.00", status: "Accepted", tone: "success" as const, valid: "Dec 4, 2026" },
  { id: "Q-SMOKE-1006", title: "Elm Street wayfinding package", customer: "Jamie Park", email: "jamie.park@example.com", amount: "$1,100.00", status: "Voided", tone: "neutral" as const, valid: "Dec 1, 2026" },
  { id: "Q-SMOKE-0998", title: "Foundry Labs rebrand signage package", customer: "Taylor Nguyen", email: "taylor@example.com", amount: "$1,750.00", status: "Accepted", tone: "success" as const, valid: "Nov 21, 2026" },
];

export function QuotesScreen() {
  return (
    <div className="mx-auto w-full max-w-[840px] px-0 pb-4">
      <div className="flex h-7 items-center justify-between pt-[31px]">
        <h1 className="text-[17px] leading-6 font-semibold tracking-tight text-foreground">
          Quotes
        </h1>
        <div className="flex items-center gap-1.5">
          <ToolButton><Download aria-hidden="true" className="size-3" />Export CSV</ToolButton>
          <ToolButton>Archived</ToolButton>
          <ToolButton primary><Plus aria-hidden="true" className="size-3" />Create</ToolButton>
        </div>
      </div>

      <div className="mt-[38px] flex h-10 items-start gap-2 rounded-lg border border-primary/20 bg-primary/[0.04] px-3 py-1.5">
        <Sparkles aria-hidden="true" className="mt-px size-3.5 shrink-0 text-primary-ink" />
        <span className="min-w-0">
          <span className="block text-[11px] font-medium text-foreground">
            Quotes turn inquiries into revenue
          </span>
          <span className="block truncate text-[9px] text-muted-foreground">
            Create line-item quotes, share a customer link, and track when
            they&apos;re viewed, accepted, or expired.
          </span>
        </span>
      </div>

      <div className="-mt-[6px] rounded-lg border border-border/70 bg-card px-3 pb-1">
        <Toolbar filters={["All statuses", "Newest first"]} />
        <p className="pb-2 text-xs text-muted-foreground">13 quotes</p>
        <div className="grid grid-cols-[1.4fr_1.6fr_1fr_0.9fr_0.8fr] border-y border-border/60 py-2 text-[8px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
          <span>Quote</span>
          <span>Customer</span>
          <span>Valid until</span>
          <span>Total</span>
          <span>Status</span>
        </div>
        {quotes.map((quote) => (
          <div
            className="-mt-[2px] grid h-12 grid-cols-[1.4fr_1.6fr_1fr_0.9fr_0.8fr] items-center border-b border-border/50 text-[7px] leading-[12px] last:border-b-0"
            key={quote.id}
          >
            <span className="min-w-0">
              <span className="block truncate font-medium text-foreground">
                {quote.id}
              </span>
              <span className="block truncate text-[9px] text-muted-foreground">
                {quote.title}
              </span>
              {quote.flag ? (
                <span className="mt-px inline-block rounded bg-warning/10 px-1 py-px text-[8px] text-warning-ink">
                  {quote.flag}
                </span>
              ) : null}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-medium text-foreground">
                {quote.customer}
              </span>
              <span className="block truncate text-[9px] text-muted-foreground">
                {quote.email}
              </span>
            </span>
            <span className="text-foreground">{quote.valid}</span>
            <span className="font-medium text-foreground tabular-nums">
              {quote.amount}
            </span>
            <StatusBadge size="sm" tone={quote.tone} label={quote.status} />
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Follow-ups                                                                 */
/* -------------------------------------------------------------------------- */

