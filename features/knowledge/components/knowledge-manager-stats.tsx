"use client";

/** Stat card used by the knowledge manager header stats. */

import {
  Layers,
} from "lucide-react";

/*  Stat Card                                                                 */
/* -------------------------------------------------------------------------- */

export function StatCard({
  icon: Icon,
  label,
  value,
  description,
}: {
  icon: typeof Layers;
  label: string;
  value: number | string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border/75 bg-card/97 p-4">
      <div className="rounded-lg bg-muted p-2">
        <Icon className="size-4 text-muted-foreground" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className="mt-0.5 text-2xl font-semibold tracking-tight text-foreground">
          {value}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
