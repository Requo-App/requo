"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { NavigationMenu as NavigationMenuPrimitive } from "radix-ui";

import {
  MarketingNavExternalArrow,
  MarketingNavIcon,
  type MarketingNavIconKey,
} from "@/components/marketing/marketing-nav-icons";
import { cn } from "@/lib/utils";

const highlightTransition = {
  // Mirrors `--motion-duration-fast` / `--motion-ease-standard`. Motion needs
  // numbers here, so the shared values are duplicated rather than a CSS var.
  duration: 0.15,
  ease: [0.32, 0.72, 0, 1] as const,
};

export type MarketingMenuItem = {
  href: string;
  icon: MarketingNavIconKey;
  title: string;
  description: string;
  badge?: string;
  /** Renders the reference card's muted outbound arrow in the third column. */
  external?: boolean;
};

/**
 * One menu column. The list owns the hover/focus state so a single highlight
 * can glide between rows with a shared `layoutId`; the current route keeps a
 * separate resting tint and `aria-current="page"`.
 */
export function MarketingMenuList({
  items,
  className,
  onNavigate,
}: {
  items: readonly MarketingMenuItem[];
  className?: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const highlightId = useId();
  const reduceMotion = useReducedMotion();
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  // Focus outranks hover: a keyboard visitor must be able to see the row they
  // are on even when the pointer happens to rest over a different one.
  const highlightedHref = focused ?? hovered;

  return (
    <ul className={className}>
      {items.map((item) => (
        <li className="min-w-0" key={item.title}>
          <MarketingMenuLink
            badge={item.badge}
            current={pathname === item.href}
            description={item.description}
            external={item.external}
            highlighted={highlightedHref === item.title}
            href={item.href}
            icon={item.icon}
            // A reduced-motion visitor gets the same highlight without the
            // shared-layout glide between rows.
            layoutId={
              reduceMotion
                ? undefined
                : `marketing-nav-highlight-${highlightId}`
            }
            onBlur={() =>
              setFocused((current) => (current === item.title ? null : current))
            }
            onFocus={() => setFocused(item.title)}
            onHover={() => setHovered(item.title)}
            onHoverEnd={() =>
              setHovered((current) => (current === item.title ? null : current))
            }
            onNavigate={onNavigate}
            title={item.title}
          />
        </li>
      ))}
    </ul>
  );
}

export function MarketingMenuLink({
  href,
  icon,
  title,
  description,
  badge,
  external = false,
  current = false,
  highlighted = false,
  layoutId,
  onFocus,
  onBlur,
  onHover,
  onHoverEnd,
  className,
  onNavigate,
}: MarketingMenuItem & {
  current?: boolean;
  highlighted?: boolean;
  layoutId?: string;
  onFocus?: () => void;
  onBlur?: () => void;
  onHover?: () => void;
  onHoverEnd?: () => void;
  className?: string;
  onNavigate?: () => void;
}) {
  return (
    <NavigationMenuPrimitive.Link asChild>
      <Link
        aria-current={current ? "page" : undefined}
        className={cn(
          /*
           * The reference row is a three-column grid: icon, text, outbound
           * arrow. The empty third column still claims its 14px gap, which is
           * why the text column measures 247px inside a 331px row.
           */
          "marketing-nav-item group relative grid min-w-0 grid-cols-[auto_1fr_auto] items-center gap-3.5 p-2 outline-none",
          className,
        )}
        data-slot="marketing-menu-link"
        href={href}
        onBlur={onBlur}
        onClick={onNavigate}
        onFocus={onFocus}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") {
            onHover?.();
          }
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") {
            onHoverEnd?.();
          }
        }}
      >
        {current ? (
          <span
            aria-hidden="true"
            className="marketing-nav-row-highlight pointer-events-none absolute inset-0"
          />
        ) : null}

        {highlighted && !current ? (
          <motion.span
            aria-hidden="true"
            className="marketing-nav-row-highlight pointer-events-none absolute inset-0"
            layoutId={layoutId}
            transition={highlightTransition}
          />
        ) : null}

        <span className="marketing-nav-tile relative z-10 flex size-10 shrink-0 items-center justify-center">
          <MarketingNavIcon className="size-4 text-primary" icon={icon} />
        </span>

        <div className="relative z-10 min-w-0 space-y-0.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm leading-5 font-medium text-foreground">
              {title}
            </span>
            {badge ? (
              <span className="marketing-nav-badge shrink-0">{badge}</span>
            ) : null}
          </div>
          <p className="marketing-nav-description line-clamp-1 text-xs">
            {description}
          </p>
        </div>

        {external ? (
          <MarketingNavExternalArrow className="marketing-nav-arrow relative z-10 size-4 shrink-0" />
        ) : null}
      </Link>
    </NavigationMenuPrimitive.Link>
  );
}
