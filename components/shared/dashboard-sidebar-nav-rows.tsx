"use client";

/** Dashboard sidebar nav-row renderers: flat and grouped, query-filtered. */

import { cn } from "@/lib/utils";
import { Badge } from "@/components/shared/badge";

/**
 * Collapsible navigation panel with two presentations:
 *
 * - Panel (default): expanded 264px wide with p 12, radius/3xl (24px), a white
 *   1px border, elevation shadow, and secondary bg; collapsed 60px wide
 *   (36px icon items + 12px padding).
 * - Inset (`inset`): a seamless rail on the shell frame with a constant 8px
 *   padding. Expanded 264px, collapsed 52px (8px padding + a 36px icon
 *   column). Rows stay left-anchored while the rail narrows, so icons hold
 *   their x instead of sliding.
 *
 * The two states morph into each other: only the panel width animates (plus a
 * cheap opacity fade on labels / badges / kbd), so the collapse never pays for
 * per-label width or filter transitions.
 */

import { NavItem } from "./dashboard-sidebar-nav-item";
import type {
  DashboardNavGroup,
  DashboardNavItem,
} from "./dashboard-sidebar-shared";
export function NavRows({
  items,
  query,
  selected,
  collapsed,
  inset,
  secondaryMatch,
}: {
  items: DashboardNavItem[];
  query: string;
  selected: string;
  collapsed: boolean;
  inset: boolean;
  /** Whether Settings matches, so "No results" only shows when nothing does. */
  secondaryMatch: boolean;
}) {
  const shown = items.filter((item) => item.label.toLocaleLowerCase().includes(query));
  if (shown.length === 0 && !secondaryMatch && !collapsed) {
    return <p className="px-2 py-3 text-body-regular text-muted-foreground">No results</p>;
  }
  return shown.map((item) => {
      const isSelected = selected === item.key;
      return (
        <NavItem
          key={item.key}
          icon={item.icon}
          label={item.label}
          href={item.href}
          isSelected={isSelected}
          collapsed={collapsed}
          inset={inset}
          badge={
            item.badge !== undefined ? (
              <Badge color="neutral">{item.badge}</Badge>
            ) : undefined
          }
          badgeLabel={item.badgeLabel}
        />
      );
    });
}

export function GroupedNavRows({
  groups,
  query,
  selected,
  collapsed,
  inset,
  secondaryMatch,
}: {
  groups: DashboardNavGroup[];
  query: string;
  selected: string;
  collapsed: boolean;
  inset: boolean;
  /** Whether Settings matches, so "No results" only shows when nothing does. */
  secondaryMatch: boolean;
}) {
  const filtered = groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        item.label.toLocaleLowerCase().includes(query),
      ),
    }))
    .filter((group) => group.items.length > 0);
  if (filtered.length === 0 && !secondaryMatch && !collapsed) {
    return <p className="px-2 py-3 text-body-regular text-muted-foreground">No results</p>;
  }
  return filtered.map((group, groupIndex) => (
    <div
      key={group.label ?? `group-${groupIndex}`}
      className={cn("flex w-full flex-col gap-0.5", collapsed && "items-start")}
    >
      {group.label ? (
        <div
          className={cn(
            "flex w-full items-center overflow-hidden px-2 text-xs font-medium text-muted-foreground/70 transition-[height,margin-top,opacity] shell-sidebar-motion",
            collapsed ? "mt-0 h-0 opacity-0" : "mt-0.5 h-8 opacity-100",
          )}
        >
          <span className="truncate">{group.label}</span>
        </div>
      ) : null}
      {group.items.map((item) => {
        const isSelected = selected === item.key;
        return (
          <NavItem
            key={item.key}
            icon={item.icon}
            label={item.label}
            href={item.href}
            isSelected={isSelected}
            collapsed={collapsed}
            inset={inset}
            badge={
              item.badge !== undefined ? (
                <Badge color="neutral">{item.badge}</Badge>
              ) : undefined
            }
            badgeLabel={item.badgeLabel}
          />
        );
      })}
    </div>
  ));
}
