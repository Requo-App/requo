/** Admin tour previews: quote library, members, analytics, services. */
"use client";

import {
  Package,
} from "lucide-react";

import { PreviewSidebar } from "./tour-previews-shared";
export function QuoteLibraryPreview() {
  return (
    <div className="flex gap-3">
      <PreviewSidebar highlight="Quote library" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="rounded-lg border border-border/50 bg-card p-3">
          <p className="text-[11px] font-medium text-foreground">Quote library</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            Save reusable items so quotes come together fast.
          </p>
          <div className="mt-2 space-y-1.5">
            <div className="flex items-center justify-between rounded-md border border-border/50 px-2.5 py-2">
              <span className="flex min-w-0 items-center gap-2">
                <Package className="size-3.5 shrink-0 text-primary-ink" />
                <span className="truncate text-[10px] font-medium text-foreground">Design consultation</span>
              </span>
              <span className="text-[9px] text-muted-foreground">$150</span>
            </div>
            <div className="flex items-center justify-between rounded-md border border-border/50 px-2.5 py-2">
              <span className="flex min-w-0 items-center gap-2">
                <Package className="size-3.5 shrink-0 text-primary-ink" />
                <span className="truncate text-[10px] font-medium text-foreground">Standard install</span>
              </span>
              <span className="text-[9px] text-muted-foreground">$850</span>
            </div>
            <div className="flex items-center justify-between rounded-md border border-border/50 px-2.5 py-2">
              <span className="flex min-w-0 items-center gap-2">
                <Package className="size-3.5 shrink-0 text-primary-ink" />
                <span className="truncate text-[10px] font-medium text-foreground">Monthly retainer</span>
              </span>
              <span className="text-[9px] text-muted-foreground">$2,400</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MembersPreview() {
  return (
    <div className="flex gap-3">
      <PreviewSidebar highlight="Members" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="rounded-lg border border-border/50 bg-card p-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-foreground">Members</p>
            <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-medium text-primary-ink">Invite</span>
          </div>
          <div className="mt-2 flex flex-col divide-y divide-border/50">
            <div className="flex items-center gap-2.5 py-2">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[9px] font-bold text-primary-ink">
                AJ
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-foreground">Alex Johnson</p>
                <p className="truncate text-[10px] text-muted-foreground">alex@acme.co</p>
              </div>
              <span className="rounded-full border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[8px] font-semibold uppercase text-primary-ink">Owner</span>
            </div>
            <div className="flex items-center gap-2.5 py-2">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-info/10 text-[9px] font-bold text-info-ink">
                SM
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-foreground">Sam Morgan</p>
                <p className="truncate text-[10px] text-muted-foreground">sam@acme.co</p>
              </div>
              <span className="rounded-full border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[8px] font-medium text-muted-foreground">Member</span>
            </div>
            <div className="flex items-center gap-2.5 py-2">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full border border-dashed border-border/60 text-muted-foreground">
                <span className="text-[9px]">+</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-medium text-muted-foreground">Invite a teammate</p>
                <p className="truncate text-[10px] text-muted-foreground">They&apos;ll get an email invitation</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AnalyticsPreview() {
  return (
    <div className="flex gap-3">
      <PreviewSidebar highlight="Analytics" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="rounded-lg border border-border/50 bg-card p-3">
          <p className="text-[11px] font-medium text-foreground">Analytics</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            See conversion and where leads drop off.
          </p>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            <div className="rounded-md border border-border/50 px-2 py-2 text-center">
              <p className="text-[13px] font-semibold text-foreground">68%</p>
              <p className="text-[9px] text-muted-foreground">Quote rate</p>
            </div>
            <div className="rounded-md border border-border/50 px-2 py-2 text-center">
              <p className="text-[13px] font-semibold text-foreground">41%</p>
              <p className="text-[9px] text-muted-foreground">Accepted</p>
            </div>
            <div className="rounded-md border border-border/50 px-2 py-2 text-center">
              <p className="text-[13px] font-semibold text-foreground">2.1d</p>
              <p className="text-[9px] text-muted-foreground">Response</p>
            </div>
          </div>
          <div className="mt-1.5 rounded-md border border-border/50 px-2.5 py-2">
            <p className="text-[10px] font-medium text-foreground">Where leads stall</p>
            <p className="text-[9px] text-muted-foreground">Quotes viewed but not replied — nudge with a follow-up</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ServicesPreview() {
  return (
    <div className="flex gap-3">
      <PreviewSidebar highlight="Services" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="rounded-lg border border-border/50 bg-card p-3">
          <p className="text-[11px] font-medium text-foreground">Services</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            Each service has its own form, public page, and link.
          </p>
          <div className="mt-2 space-y-1.5">
            <div className="flex items-center justify-between rounded-md border border-border/50 px-2.5 py-2">
              <span className="text-[10px] font-medium text-foreground">Deep cleaning</span>
              <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[8px] font-medium text-primary-ink">Live</span>
            </div>
            <div className="flex items-center justify-between rounded-md border border-border/50 px-2.5 py-2">
              <span className="text-[10px] font-medium text-foreground">Window washing</span>
              <span className="rounded-full border border-border/60 px-1.5 py-0.5 text-[8px] text-muted-foreground">Draft</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
