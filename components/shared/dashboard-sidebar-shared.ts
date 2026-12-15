"use client";

/** Shared dashboard-sidebar types, navigation catalogue, and platform shortcut helpers. */

import {
  type ComponentType,
} from "react";
import {
  Asterisk,
  Calendar,
  Home,
  Image as ImageIcon,
  Landmark,
  Megaphone,
  MessageCircle,
  UserRound,
} from "lucide-react";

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

export type IconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;

/** A primary navigation row. Rows without an `href` are decoration only. */
export interface DashboardNavItem {
  key: string;
  label: string;
  icon: IconComponent;
  href?: string;
  badge?: string | number;
  /**
   * Screen-reader suffix for the badge (e.g. "4 unread"). The visible badge
   * is otherwise hidden from assistive tech because the row sets an explicit
   * `aria-label` from `label` alone.
   */
  badgeLabel?: string;
}

/**
 * A section of navigation rows. A missing/empty label renders the rows without
 * a section header (e.g. the standalone Home row).
 */
export interface DashboardNavGroup {
  label?: string;
  items: DashboardNavItem[];
}

/** Kept as a name for callers that typed their `selected` prop; any key works. */
export type DashboardNavKey = string;

export function subscribeToPlatform() {
  return () => {};
}

export function getShortcutHint() {
  return /Mac|iPhone|iPad|iPod/.test(navigator.platform) ? "⌘ K" : "Ctrl K";
}

export function getServerShortcutHint() {
  return "Ctrl K";
}

/** The Pro dashboard's navigation, the default set. */
export const DASHBOARD_NAV: DashboardNavItem[] = [
  { key: "home", label: "Home", icon: Home, href: "/templates/dashboard", badge: 152 },
  { key: "marketing", label: "Marketing", icon: Megaphone, href: "/templates/marketing" },
  { key: "calendar", label: "Calendar", icon: Calendar, href: "/templates/calendar" },
  { key: "finance", label: "Finance", icon: Landmark, href: "/templates/finance" },
  { key: "medical", label: "Medical Report", icon: Asterisk, href: "/templates/medical-profile" },
  { key: "ai-chat", label: "AI Chat", icon: MessageCircle, href: "/templates/ai-chat" },
  { key: "ai-image", label: "AI Image Generation", icon: ImageIcon, href: "/templates/ai-image-generation" },
  { key: "profile", label: "Profile", icon: UserRound, href: "/templates/ai-profile" },
];

/**
 * The primary rows. A component of its own so the closures over `collapsed`
 * and the search query live here: built inline in the sidebar, the compiler
 * could not tell they leave `mobile` untouched and dropped the sidebar's
 * manual memoization.
 */
