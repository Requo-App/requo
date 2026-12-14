"use client";

/** Hero-preview chrome: app sidebar, top bar, and toolbar pieces shared by screens. */

import {
  BellRing,
  ChevronDown,
  ChevronsUpDown,
  Search,
  Settings,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The hero preview shows Requo's real product UI, not a generic analytics
 * mock: the home greeting and priority queue, the inquiries table, quotes,
 * follow-ups, and the Assistant. It keeps the measured hero shell (1312px tab
 * strip, 1183x580 window, 12px top radius) while the screens themselves follow
 * the dashboard's sidebar, top bar, stat cards, and status vocabulary.
 */

import {
  primaryNav,
  tabs,
  type TabKey,
} from "./marketing-hero-preview-shared";
function SidebarRow({
  label,
  icon: Icon,
  active,
  badge,
}: {
  label: string;
  icon: LucideIcon;
  active?: boolean;
  badge?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-7.5 shrink-0 items-center gap-2 rounded-md px-2 text-[11px]",
        active
          ? "bg-foreground/8 font-medium text-foreground"
          : "text-muted-foreground",
      )}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {badge ? (
        <span className="text-[10px] tabular-nums text-muted-foreground">
          {badge}
        </span>
      ) : null}
    </div>
  );
}

export function AppSidebar({ active }: { active: TabKey }) {
  const activeLabel = tabs.find((tab) => tab.key === active)?.title ?? "Home";

  return (
    <nav
      aria-label="Requo app navigation"
      className="flex w-47.75 shrink-0 flex-col bg-muted px-3.5 py-3"
    >
      <div className="flex h-6.5 shrink-0 items-center gap-1.5 rounded-md px-1">
        <span className="grid size-6.5 shrink-0 place-items-center rounded-md bg-card text-[9px] font-semibold text-foreground">
          BP
        </span>
        <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-foreground">
          BrightSide Print
        </span>
        <span className="shrink-0 rounded bg-primary/10 px-1 py-px text-[7px] font-medium text-primary-ink">
          Business
        </span>
        <ChevronsUpDown aria-hidden="true" className="size-2.5 shrink-0 text-muted-foreground" />
      </div>

      <div className="mt-2 flex h-7.5 shrink-0 items-center gap-2 rounded-md bg-foreground/8 px-2.5 text-[11px] text-muted-foreground">
        <Search aria-hidden="true" className="size-3.5" />
        Search
        <kbd className="ml-auto text-[8px] text-muted-foreground">Ctrl K</kbd>
      </div>

      <div className="mt-2 flex min-h-0 flex-1 flex-col gap-px overflow-hidden">
        {primaryNav.slice(0, 1).map((item) => (
          <SidebarRow
            active={item.label === activeLabel}
            icon={item.icon}
            key={item.label}
            label={item.label}
          />
        ))}
        <span className="mt-2 px-2 text-[8px] font-medium tracking-wide text-muted-foreground uppercase">
          Sales
        </span>
        {primaryNav.slice(1, 7).map((item) => (
          <SidebarRow
            active={item.label === activeLabel}
            badge={item.badge}
            icon={item.icon}
            key={item.label}
            label={item.label}
          />
        ))}
        <span className="mt-2 px-2 text-[8px] font-medium tracking-wide text-muted-foreground uppercase">
          Business
        </span>
        {primaryNav.slice(7).map((item) => (
          <SidebarRow
            active={item.label === activeLabel}
            icon={item.icon}
            key={item.label}
            label={item.label}
          />
        ))}
      </div>

      <div className="mt-1 flex shrink-0 flex-col gap-px">
        <SidebarRow icon={Settings} label="Settings" />
      </div>
      <div className="mt-1 flex h-11 shrink-0 items-center gap-2 rounded-md bg-foreground/8 px-2">
        <span className="grid size-6 place-items-center rounded bg-muted text-[10px] font-medium text-foreground">
          M
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium text-foreground">
            Morgan
          </span>
          <span className="block truncate text-[10px] text-muted-foreground">
            user@email.com
          </span>
        </span>
        <ChevronDown aria-hidden="true" className="size-3 text-muted-foreground" />
      </div>
    </nav>
  );
}

export function TopBar({ title, icon: Icon }: { title: string; icon: LucideIcon }) {
  return (
    <div className="flex h-10 shrink-0 items-start justify-between px-2 pt-1">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-foreground">
        <Icon aria-hidden="true" className="size-3.5" />
        {title}
      </div>
      <span className="relative grid size-6 place-items-center text-muted-foreground">
        <BellRing aria-hidden="true" className="size-4" />
        <span className="absolute -top-0.5 -right-1 grid size-3.5 place-items-center rounded-full bg-foreground text-[8px] font-semibold text-background">
          1
        </span>
      </span>
    </div>
  );
}

export function ToolButton({
  children,
  primary = false,
}: {
  children: React.ReactNode;
  primary?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium",
        primary
          ? "bg-primary text-primary-foreground"
          : "bg-card text-foreground",
      )}
    >
      {children}
    </span>
  );
}

export function Toolbar({ filters }: { filters: string[] }) {
  return (
    <div className="mt-[37px] flex h-8 shrink-0 items-center gap-2 text-[16px] leading-[18px]">
      <span className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border border-border px-2.5 text-xs text-muted-foreground">
        <Search aria-hidden="true" className="size-3.5" />
        Search customer, email, or subject
      </span>
      {filters.map((filter) => (
        <span
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-border px-2 text-[11px] text-muted-foreground"
          key={filter}
        >
          {filter}
          <ChevronDown aria-hidden="true" className="size-3" />
        </span>
      ))}
      <span className="text-xs text-muted-foreground">Clear</span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Home                                                                       */
/* -------------------------------------------------------------------------- */

