"use client";

/** Hero-preview follow-ups screen. */

import {
  BellRing,
  CheckCircle2,
  Clock,
  Plus,
  Sparkles,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";

/**
 * The hero preview shows Requo's real product UI, not a generic analytics
 * mock: the home greeting and priority queue, the inquiries table, quotes,
 * follow-ups, and the Assistant. It keeps the measured hero shell (1312px tab
 * strip, 1183x580 window, 12px top radius) while the screens themselves follow
 * the dashboard's sidebar, top bar, stat cards, and status vocabulary.
 */

import { ToolButton } from "./marketing-hero-preview-chrome";
const followUpColumns = [
  { title: "Needs attention now", count: 0, icon: BellRing },
  { title: "Due today", count: 1, icon: Clock },
  { title: "Upcoming", count: 4, icon: Clock },
];

const followUpCards = [
  { id: "f1", column: 1, name: "Taylor Nguyen", title: "Follow up on viewed quote", meta: "Due Nov 24, 2026 · via Email" },
  { id: "f2", column: 2, name: "Taylor Nguyen", title: "Confirm storefront install timing", meta: "Due Nov 25, 2026 · via Phone" },
  { id: "f3", column: 2, name: "Grant Morgan", title: "Follow up on sent quote", meta: "Due Nov 27, 2026 · via Email" },
  { id: "f4", column: 2, name: "Jules Flores", title: "Follow up on sent quote", meta: "Due Nov 27, 2026 · via Email" },
  { id: "f5", column: 2, name: "Leo Bennett", title: "Follow up on sent quote", meta: "Due Nov 28, 2026 · via Email" },
];

export function FollowUpsScreen() {
  return (
    <div className="mx-auto w-full max-w-[840px] px-0 pb-4">
      <div className="flex h-7 items-center justify-between pt-[31px]">
        <h1 className="text-[17px] leading-6 font-semibold tracking-tight text-foreground">
          Follow-ups
        </h1>
      </div>

      <div className="mt-[35px] flex h-10 items-start gap-2 rounded-lg border border-primary/20 bg-primary/[0.04] px-3 py-1.5">
        <Sparkles aria-hidden="true" className="mt-px size-3.5 shrink-0 text-primary-ink" />
        <span className="min-w-0">
          <span className="block text-[11px] font-medium text-foreground">
            Recover quiet quotes
          </span>
          <span className="block truncate text-[9px] text-muted-foreground">
            Work overdue quotes first, review and send the next message, and
            record what happened.
          </span>
        </span>
      </div>

      <div className="-mt-[19px] flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          You&apos;re all caught up
        </span>
        <div className="flex items-center gap-1.5">
          <ToolButton>History</ToolButton>
          <span className="text-[11px] text-muted-foreground">View all</span>
          <ToolButton primary><Plus aria-hidden="true" className="size-3" />Create</ToolButton>
        </div>
      </div>

      <div className="mt-[30px] grid grid-cols-3 gap-3">
        {followUpColumns.map((column, index) => {
          const Icon = column.icon;
          const cards = followUpCards.filter((card) => card.column === index);
          return (
            <div
              className="min-h-[300px] rounded-lg border border-border/70 bg-muted/30 p-2"
              key={column.title}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-foreground">
                  <Icon aria-hidden="true" className="size-3.5" />
                  {column.title}
                </span>
                <Badge className="h-4 px-1 text-[9px]" variant="secondary">
                  {column.count}
                </Badge>
              </div>
              {index === 0 ? (
                <p className="mt-3 text-[10px] text-muted-foreground">
                  You&apos;re all caught up — no overdue follow-ups.
                </p>
              ) : (
                <div className="mt-[22px] flex flex-col gap-0">
                  {cards.map((card) => (
                    <div
                      className="rounded-lg border border-border/70 bg-card p-2"
                      key={card.id}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-[11px] font-medium text-foreground">
                          {card.name}
                        </span>
                        <span className="rounded bg-muted px-1 py-px text-[8px] text-muted-foreground">
                          Manual
                        </span>
                      </div>
                      <p className="mt-[26px] truncate text-[10px] text-foreground">
                        {card.title}
                      </p>
                      <p className="mt-0.5 truncate text-[9px] text-muted-foreground">
                        {card.meta}
                      </p>
                      <div className="mt-2 flex items-center gap-1.5">
                        <span className="inline-flex h-4 items-center gap-0.5 rounded bg-primary px-1 text-[8px] font-medium text-primary-foreground">
                          <CheckCircle2 aria-hidden="true" className="size-2.5" />
                          Done
                        </span>
                        <span className="inline-flex h-4 items-center gap-0.5 rounded border border-border px-1 text-[8px] text-muted-foreground">
                          <Clock aria-hidden="true" className="size-2.5" />
                          Dismiss
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Assistant                                                                  */
/* -------------------------------------------------------------------------- */

