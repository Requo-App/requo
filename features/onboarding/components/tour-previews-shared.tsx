/** Shared preview primitives for the dashboard tour previews. */
"use client";

import {
  ArrowRight,
  BarChart3,
  BellRing,
  FileText,
  Home,
  Inbox,
  Package,
  PencilRuler,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

export function PreviewNavItem({
  icon: Icon,
  label,
  active,
}: {
  icon: LucideIcon;
  label: string;
  active?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px]",
        active
          ? "border border-primary/12 bg-primary/10 font-medium text-primary-ink"
          : "text-muted-foreground",
      )}
    >
      <Icon className={cn("size-3.5", active && "text-primary-ink")} />
      <span>{label}</span>
    </div>
  );
}

export function PreviewSidebar({ highlight }: { highlight?: string }) {
  const items = [
    { icon: Home, label: "Home" },
    { icon: Inbox, label: "Inquiries" },
    { icon: FileText, label: "Quotes" },
    { icon: BellRing, label: "Follow-ups" },
    { icon: Sparkles, label: "Assistant" },
    { icon: PencilRuler, label: "Services" },
    { icon: Package, label: "Quote library" },
    { icon: Users, label: "Members" },
    { icon: BarChart3, label: "Analytics" },
  ];

  return (
    <div className="flex w-[7.5rem] shrink-0 flex-col gap-0.5 rounded-lg border border-border/50 bg-card p-1.5">
      <div className="mb-1.5 flex items-center gap-2 rounded-md border border-border/40 px-2 py-1.5">
        <div className="flex size-5 items-center justify-center rounded bg-primary/10 text-[8px] font-bold text-primary-ink">
          AB
        </div>
        <div className="min-w-0">
          <p className="truncate text-[9px] font-medium text-foreground">Acme Business</p>
        </div>
      </div>
      {items.map((item) => (
        <PreviewNavItem
          active={item.label === highlight}
          icon={item.icon}
          key={item.label}
          label={item.label}
        />
      ))}
    </div>
  );
}

export function PreviewAttentionRow({
  icon: Icon,
  title,
  description,
  tone,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  tone: "urgent" | "normal" | "positive";
}) {
  return (
    <div className="flex items-center gap-2.5 py-2">
      <div
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-full",
          tone === "urgent" && "bg-destructive/10 text-destructive-ink",
          tone === "normal" && "bg-primary/10 text-primary-ink",
          tone === "positive" && "bg-success/10 text-success-ink",
        )}
      >
        <Icon className="size-3" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] font-semibold text-foreground">{title}</p>
        <p className="truncate text-[10px] text-muted-foreground">{description}</p>
      </div>
      <ArrowRight className="size-3 shrink-0 text-muted-foreground/50" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Exported preview scenes                                                   */
/* -------------------------------------------------------------------------- */
