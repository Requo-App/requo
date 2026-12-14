"use client";

/** Hero-preview inquiries screen. */

import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Wrench,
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
const inquiries = [
  { name: "Priya Kim", email: "priya.kim@example.com", source: "Manual", status: "Overdue", tone: "danger" as const, date: "Nov 23, 2026" },
  { name: "Diego Kim", email: "diego.kim@example.com", source: "Manual", status: "Quoted", tone: "highlight" as const, date: "Nov 19, 2026" },
  { name: "Taylor Nguyen", email: "taylor@example.com", source: "Unknown", status: "Quoted", tone: "highlight" as const, date: "Nov 19, 2026" },
  { name: "Ivan Young", email: "ivan.young@example.com", source: "Unknown", status: "Overdue", tone: "danger" as const, date: "Nov 6, 2026" },
  { name: "Taylor Nguyen", email: "taylor@example.com", source: "Unknown", status: "Waiting", tone: "warning" as const, date: "Nov 3, 2026" },
  { name: "Grant Flores", email: "grant.flores@example.com", source: "Unknown", status: "Lost", tone: "danger" as const, date: "Nov 3, 2026" },
  { name: "Camille Kim", email: "camille.kim@example.com", source: "Manual", status: "Waiting", tone: "warning" as const, date: "Nov 3, 2026" },
  { name: "Kara Reyes", email: "kara.reyes@example.com", source: "Manual", status: "Lost", tone: "danger" as const, date: "Oct 23, 2026" },
];

export function InquiriesScreen() {
  return (
    <div className="mx-auto w-full max-w-[840px] px-0 pb-4">
      <div className="flex h-7 items-center justify-between pt-[32px]">
        <h1 className="text-[17px] leading-6 font-semibold tracking-tight text-foreground">
          Inquiries
        </h1>
        <div className="flex items-center gap-1.5">
          <ToolButton><Download aria-hidden="true" className="size-3" />Export CSV</ToolButton>
          <ToolButton><Archive aria-hidden="true" className="size-3" />Archived (1)</ToolButton>
          <ToolButton primary><Plus aria-hidden="true" className="size-3" />Quick-add</ToolButton>
        </div>
      </div>

      <div className="rounded-lg border border-border/70 bg-card px-3 pb-1">
        <Toolbar filters={["All statuses", "All servic...", "All sources", "Newest f..."]} />
        <p className="mt-1 pt-[5px] pb-2 text-xs text-muted-foreground">
          20 inquiries
        </p>
        <div className="-mt-[8px] grid grid-cols-[28px_2fr_1.4fr_1fr_1fr_0.9fr] border-y border-border/60 pt-[11px] pb-[5px] text-[5px] leading-[8px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
          <span />
          <span>Customer</span>
          <span>Service</span>
          <span>Source</span>
          <span>Status</span>
          <span>Created</span>
        </div>
        {inquiries.map((row) => (
          <div
            className="grid h-12 grid-cols-[28px_2fr_1.4fr_1fr_1fr_0.9fr] items-center border-b border-border/50 text-[8px] leading-[12px] last:border-b-0"
            key={`${row.email}-${row.date}`}
          >
            <span className="size-3 rounded-sm border border-border" />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 truncate font-medium text-foreground">
                <span className="size-1.5 shrink-0 rounded-full bg-success" />
                {row.name}
              </span>
              <span className="block truncate text-[10px] text-muted-foreground">
                {row.email}
              </span>
            </span>
            <span className="flex items-center gap-1.5 truncate text-foreground">
              <Wrench aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
              Project request
            </span>
            <span className="text-foreground">{row.source}</span>
            <span>
              <StatusBadge size="sm" tone={row.tone} label={row.status} />
            </span>
            <span className="text-muted-foreground">{row.date}</span>
          </div>
        ))}
        <div className="flex h-10 items-center justify-between text-[10px] text-muted-foreground">
          <span>Showing 1-10 of 20</span>
          <span className="flex items-center gap-2">
            <span className="flex items-center gap-0.5 text-muted-foreground/60">
              <ChevronLeft aria-hidden="true" className="size-3" />
              Previous
            </span>
            <span className="grid size-5 place-items-center rounded border border-border text-foreground">
              1
            </span>
            <span>2</span>
            <span className="flex items-center gap-0.5">
              Next
              <ChevronRight aria-hidden="true" className="size-3" />
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Quotes                                                                     */
/* -------------------------------------------------------------------------- */

