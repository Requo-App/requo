"use client";

/** Marketing nav trigger/panel primitives: trigger button, panel footer, solution promo. */
import { defaultTriggerClass } from "./marketing-main-nav-data";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  BarChart3,
  BellRing,
  ChevronDown,
  FileSignature,
  FileText,
  Inbox,
  Receipt,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { NavigationMenu as NavigationMenuPrimitive } from "radix-ui";

import { BrandLogoIcon } from "@/components/shared/brand-mark";
import {
  MarketingMenuList,
  type MarketingMenuItem,
} from "@/components/marketing/marketing-menu-link";
import { MarketingNavFooterArrow } from "@/components/marketing/marketing-nav-icons";
import { solutionHref } from "@/components/marketing/solutions-data";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuList,
} from "@/components/ui/navigation-menu";
import { cn } from "@/lib/utils";

export function NavTrigger({
  triggerClassName,
  children,
  open,
  onArrowDown,
  onRequestClose,
}: {
  triggerClassName?: string;
  children: ReactNode;
  open: boolean;
  /** Returns true when it opened the menu and handled the key itself. */
  onArrowDown?: () => boolean;
  onRequestClose?: () => void;
}) {
  return (
    <NavigationMenuPrimitive.Trigger asChild>
      <button
        className={cn(defaultTriggerClass, "gap-1.5", triggerClassName, "group")}
        onClick={() => {
          if (open) {
            onRequestClose?.();
          }
        }}
        onKeyDown={(event) => {
          if (
            event.key !== "ArrowDown" ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey
          ) {
            return;
          }

          // Leave the key to Radix when this trigger is already open so its
          // own focus-first-item handling runs.
          if (onArrowDown?.()) {
            event.preventDefault();
          }
        }}
        type="button"
      >
        {children}
        <ChevronDown
          aria-hidden="true"
          className="relative top-px size-3 opacity-75 transition duration-300 group-data-[state=open]:translate-y-px"
        />
      </button>
    </NavigationMenuPrimitive.Trigger>
  );
}

export type MenuValue = "product" | "solutions" | "resources";

export function PanelFooter({
  children,
  dot = false,
  href,
  linkLabel,
}: {
  children: ReactNode;
  dot?: boolean;
  href: string;
  linkLabel: string;
}) {
  return (
    <Link className="marketing-nav-footer" href={href}>
      {dot ? (
        <span className="relative flex size-2 shrink-0">
          <span
            aria-hidden="true"
            className="absolute inline-flex size-full animate-ping rounded-full bg-destructive opacity-60"
          />
          <span
            aria-hidden="true"
            className="relative inline-flex size-2 rounded-full bg-destructive"
          />
        </span>
      ) : null}
      <span className={dot ? "ml-1" : undefined}>{children}</span>
      <span className="font-medium text-foreground">{linkLabel}</span>
      <MarketingNavFooterArrow className="size-3.5" />
    </Link>
  );
}

export function SolutionPromo({ title }: { title: string }) {
  return (
    <Link
      aria-label={title}
      className="marketing-nav-promo group/promo"
      href="/about"
    >
      <span aria-hidden="true" className="marketing-nav-promo-art">
        <span className="marketing-nav-promo-glow" />
      </span>
      <span aria-hidden="true" className="marketing-nav-promo-shade" />
      <span aria-hidden="true" className="marketing-nav-promo-brand">
        <BrandLogoIcon className="size-9" />
        <span>Requo</span>
      </span>
      <span className="marketing-nav-promo-tag">Case study</span>
    </Link>
  );
}

/**
 * Single navigation root for Product / Solutions / Resources so the shared
 * viewport card persists and morphs when moving between triggers instead of
 * unmounting and remounting per menu.
 */
