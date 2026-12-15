/** Core dashboard tour previews: home, inquiries, quotes, follow-ups. */
"use client";

import {
  BellRing,
  FileText,
  Inbox,
  Sparkles,
} from "lucide-react";

import { PreviewAttentionRow, PreviewSidebar } from "./tour-previews-shared";
export function HomeOverviewPreview() {
  return (
    <div className="flex gap-3">
      <PreviewSidebar highlight="Home" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="rounded-lg border border-border/50 bg-card p-2.5">
          <p className="text-[11px] font-semibold text-foreground">Welcome back, Alex</p>
          <p className="text-[10px] text-muted-foreground">3 items need attention today.</p>
          <div className="mt-2 flex items-center gap-2 rounded-lg border border-border/60 bg-muted/30 px-2.5 py-2">
            <Sparkles className="size-3.5 shrink-0 text-primary-ink" />
            <span className="text-[10px] text-muted-foreground">
              Ask Requo to draft a follow-up or summarize an inquiry…
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-border/50 bg-card p-3">
          <p className="text-[9px] font-medium uppercase tracking-wider text-muted-foreground">NEEDS ATTENTION</p>
          <p className="mt-0.5 text-[9px] text-muted-foreground">Quotes and inquiries waiting on the next step.</p>
          <div className="mt-2 flex flex-col divide-y divide-border/50">
            <PreviewAttentionRow
              icon={FileText}
              title="Q-1042 viewed, no reply in 2 days"
              description="Sarah Jenkins · Kitchen remodel"
              tone="urgent"
            />
            <PreviewAttentionRow
              icon={BellRing}
              title="Follow-up due today"
              description="Maya Fields · Studio fit-out"
              tone="normal"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function InquiriesPreview() {
  return (
    <div className="flex gap-3">
      <PreviewSidebar highlight="Inquiries" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="rounded-lg border border-border/50 bg-card p-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-foreground">Inquiries</p>
            <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-medium text-primary-ink">3 new</span>
          </div>
          <div className="mt-2 flex flex-col divide-y divide-border/50">
            <div className="flex items-center gap-2.5 py-2">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-warning/10">
                <Inbox className="size-3 text-warning-ink" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-foreground">Sarah Jenkins</p>
                <p className="truncate text-[10px] text-muted-foreground">Kitchen remodel · 10:24 AM</p>
              </div>
              <span className="rounded-full border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[8px] font-semibold uppercase text-primary-ink">New</span>
            </div>
            <div className="flex items-center gap-2.5 py-2">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-success/10">
                <Inbox className="size-3 text-success-ink" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-foreground">Leo Park</p>
                <p className="truncate text-[10px] text-muted-foreground">Tile repair · 9:02 AM</p>
              </div>
              <span className="rounded-full border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[8px] font-medium text-muted-foreground">Qualified</span>
            </div>
            <div className="flex items-center gap-2.5 py-2">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-info/10">
                <Inbox className="size-3 text-info-ink" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-foreground">Maya Fields</p>
                <p className="truncate text-[10px] text-muted-foreground">Studio fit-out · Yesterday</p>
              </div>
              <span className="rounded-full border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[8px] font-medium text-muted-foreground">Quoted</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function QuotesPreview() {
  return (
    <div className="flex gap-3">
      <PreviewSidebar highlight="Quotes" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="rounded-lg border border-border/50 bg-card p-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-foreground">Quotes</p>
          </div>
          <div className="mt-2 flex flex-col divide-y divide-border/50">
            <div className="flex items-center gap-2.5 py-2">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-warning/10">
                <FileText className="size-3 text-warning-ink" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-foreground">Kitchen remodel</p>
                <p className="truncate text-[10px] text-muted-foreground">Sarah Jenkins · $4,850</p>
              </div>
              <span className="rounded-full bg-warning/15 px-1.5 py-0.5 text-[8px] font-medium text-warning-ink">Draft</span>
            </div>
            <div className="flex items-center gap-2.5 py-2">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-info/10">
                <FileText className="size-3 text-info-ink" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-foreground">Studio fit-out</p>
                <p className="truncate text-[10px] text-muted-foreground">Maya Fields · $12,200</p>
              </div>
              <span className="rounded-full bg-info/15 px-1.5 py-0.5 text-[8px] font-medium text-info-ink">Sent</span>
            </div>
            <div className="flex items-center gap-2.5 py-2">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-success/10">
                <FileText className="size-3 text-success-ink" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-foreground">Tile repair</p>
                <p className="truncate text-[10px] text-muted-foreground">Leo Park · $1,350</p>
              </div>
              <span className="rounded-full bg-success/15 px-1.5 py-0.5 text-[8px] font-medium text-success-ink">Accepted</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FollowUpsPreview() {
  return (
    <div className="flex gap-3">
      <PreviewSidebar highlight="Follow-ups" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="rounded-lg border border-border/50 bg-card p-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-foreground">Follow-ups</p>
            <span className="rounded-full bg-warning/10 px-1.5 py-0.5 text-[9px] font-medium text-warning-ink">2 due</span>
          </div>
          <div className="mt-2 flex flex-col divide-y divide-border/50">
            <div className="flex items-center gap-2.5 py-2">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-warning/10">
                <BellRing className="size-3 text-warning-ink" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-foreground">Follow up on Q-1042</p>
                <p className="truncate text-[10px] text-muted-foreground">Sarah Jenkins · Viewed 2 days ago</p>
              </div>
              <span className="text-[9px] text-muted-foreground">Today</span>
            </div>
            <div className="flex items-center gap-2.5 py-2">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10">
                <BellRing className="size-3 text-primary-ink" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-foreground">Check in with Maya</p>
                <p className="truncate text-[10px] text-muted-foreground">Studio fit-out · Sent last week</p>
              </div>
              <span className="text-[9px] text-muted-foreground">Tomorrow</span>
            </div>
            <div className="flex items-center gap-2.5 py-2">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted">
                <BellRing className="size-3 text-muted-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-foreground">Deposit reminder</p>
                <p className="truncate text-[10px] text-muted-foreground">Leo Park · Accepted</p>
              </div>
              <span className="text-[9px] text-muted-foreground">In 3 days</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
