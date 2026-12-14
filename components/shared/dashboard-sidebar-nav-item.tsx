"use client";

/** Dashboard sidebar primitives: collapsible label slot, trigger icon, and nav item row. */

import {
  type ReactNode,
} from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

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

import type { IconComponent } from "./dashboard-sidebar-shared";

/**
 * Text/badge slot on a nav row. The narrowing rail already clips the row, so
 * the slot only fades: animating max-width/height here would add a layout pass
 * per label on every frame of the panel resize.
 */
export function Collapsible({ collapsed, children, className }: { collapsed: boolean; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "flex min-w-0 items-center overflow-hidden whitespace-nowrap transition-opacity shell-sidebar-motion",
        collapsed ? "opacity-0" : "opacity-100",
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * Sidebar trigger glyph. The panel frame is static; only the chevron swaps,
 * sliding out in the direction the rail is moving while the next state's
 * chevron slides in behind it. The outgoing chevron clears before the incoming
 * one fades up, so the two arrowheads never sit side by side at half opacity
 * (which read as a glitch at 16px). A whole-icon rotation read as a flip.
 */
export function SidebarTriggerIcon({ collapsed }: { collapsed: boolean }) {
  // Timing lives on the destination state: the entering chevron holds until
  // the outgoing one is gone, then slides in from the side the rail came from;
  // the exiting chevron starts fading immediately while it travels out. Both
  // move in the rail's direction, so the handoff reads as one arrow leaving
  // and the next following it rather than two arrows crossing.
  const chevronEnter =
    "[transition-property:opacity,translate] [transition-duration:90ms,140ms] [transition-delay:50ms,50ms] [transition-timing-function:var(--motion-ease-standard),var(--motion-ease-emphasized)] motion-reduce:[transition-delay:0ms]";
  const chevronExit =
    "[transition-property:opacity,translate] [transition-duration:60ms,140ms] [transition-timing-function:var(--motion-ease-standard),var(--motion-ease-emphasized)]";

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4"
      aria-hidden="true"
    >
      {/* Panel frame + divider, shared by both states so they never move. */}
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
      {/* Collapse: exits left, hands over to the open chevron. */}
      <path
        d="m16 15-3-3 3-3"
        className={cn(
          collapsed
            ? `${chevronExit} -translate-x-1.5 opacity-0`
            : `${chevronEnter} translate-x-0 opacity-100`,
        )}
      />
      {/* Expand: starts right of centre and slides left into place. */}
      <path
        d="m14 9 3 3-3 3"
        className={cn(
          collapsed
            ? `${chevronEnter} translate-x-0 opacity-100`
            : `${chevronExit} translate-x-1.5 opacity-0`,
        )}
      />
    </svg>
  );
}

export function NavItem({
  icon: Icon,
  label,
  badge,
  badgeLabel,
  isSelected = false,
  collapsed = false,
  inset = false,
  href = "#",
  onClick,
}: {
  icon: IconComponent;
  label: string;
  badge?: ReactNode;
  badgeLabel?: string;
  isSelected?: boolean;
  collapsed?: boolean;
  /**
   * Inset rail: the row keeps its full width and horizontal padding while the
   * rail animates, so the icon is left-anchored instead of being re-centered
   * inside a shrinking row.
   */
  inset?: boolean;
  href?: string;
  /** Action rows (e.g. Settings → modal) intercept the navigation. */
  onClick?: () => void;
}) {
  const accessibleLabel = badgeLabel ? `${label}, ${badgeLabel}` : label;
  const content = (
    <>
      {/* Collapsed: drop the gap too — it still offsets the icon next to the
          zero-width (invisible) label, leaving the icon off-center. The
          content stays `flex-1` in both states so the icon holds its x while
          the label is clipped by the rail. */}
      <span
        className={cn(
          "flex min-w-0 flex-1 items-center",
          collapsed ? "gap-0" : "gap-2",
        )}
      >
        <Icon className="size-4 shrink-0" aria-hidden />
        <Collapsible collapsed={collapsed} className="flex-1">
          <span className="truncate text-sm font-medium">{label}</span>
        </Collapsible>
      </span>
      {badge && (
        <Collapsible collapsed={collapsed} className="shrink-0">
          {badge}
        </Collapsible>
      )}
    </>
  );
  const className = cn(
    "flex h-8 w-full items-center rounded-lg",
    "text-sm font-medium text-muted-foreground",
    "transition-[background-color,color] shell-sidebar-motion",
    !isSelected &&
      "hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring/60",
    // Selected state: the row stays foreground-coloured over a slightly
    // stronger fill than hover (8% light / 10% dark), and keeps that fill
    // while hovered.
    isSelected && "bg-sidebar-selected text-sidebar-foreground",
    // Collapsed rows keep the icon on the expanded x: the inset rail already
    // has the outer 8px inset, while the panel rail swaps its row padding for
    // the 10px that centres a 16px icon in its 36px row.
    collapsed
      ? inset
        ? "justify-start gap-0 px-2"
        : "w-9 justify-start gap-0 px-2.5"
      : "justify-between gap-2 px-2",
  );

  if (onClick) {
    return (
      <a
        href={href}
        onClick={(event) => {
          event.preventDefault();
          onClick();
        }}
        aria-current={isSelected ? "page" : undefined}
        aria-label={accessibleLabel}
        title={collapsed ? label : undefined}
        className={className}
      >
        {content}
      </a>
    );
  }

  // Internal routes use Next.js Link so dashboard navigation stays
  // client-side (instant navigation + prefetch). External links and
  // decoration-only rows (href="#") keep a plain anchor.
  if (href.startsWith("/") && !href.startsWith("//")) {
    return (
      <Link
        href={href}
        prefetch
        aria-current={isSelected ? "page" : undefined}
        aria-label={accessibleLabel}
        title={collapsed ? label : undefined}
        className={className}
      >
        {content}
      </Link>
    );
  }

  return (
    <a
      href={href}
      aria-current={isSelected ? "page" : undefined}
      aria-label={accessibleLabel}
      title={collapsed ? label : undefined}
      className={className}
    >
      {content}
    </a>
  );
}
