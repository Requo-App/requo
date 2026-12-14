"use client";

/** Shared stage geometry, tab catalogue, and primary navigation for the marketing hero preview. */

import {
  BarChart3,
  BellRing,
  FileText,
  Home,
  Inbox,
  Package,
  PencilRuler,
  Receipt,
  Sparkles,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/**
 * The hero preview shows Requo's real product UI, not a generic analytics
 * mock: the home greeting and priority queue, the inquiries table, quotes,
 * follow-ups, and the Assistant. It keeps the measured hero shell (1312px tab
 * strip, 1183x580 window, 12px top radius) while the screens themselves follow
 * the dashboard's sidebar, top bar, stat cards, and status vocabulary.
 */

export const STAGE_WIDTH = 1312;
export const TAB_HEIGHT = 49;
export const BAND_HEIGHT = 628;
export const STAGE_HEIGHT = TAB_HEIGHT + BAND_HEIGHT;

export type TabKey = "home" | "inquiries" | "quotes" | "followUps" | "assistant";

export const tabs: { key: TabKey; label: string; icon: LucideIcon; title: string }[] = [
  { key: "home", label: "Home", icon: Home, title: "Home" },
  { key: "inquiries", label: "Inquiries", icon: Inbox, title: "Inquiries" },
  { key: "quotes", label: "Quotes", icon: FileText, title: "Quotes" },
  { key: "followUps", label: "Follow-ups", icon: BellRing, title: "Follow-ups" },
  { key: "assistant", label: "Assistant", icon: Sparkles, title: "Assistant" },
];

export const marketingPreviewTabs = tabs.map((tab) => tab.label);

export const primaryNav: { label: string; icon: LucideIcon; badge?: string }[] = [
  { label: "Home", icon: Home },
  { label: "Inquiries", icon: Inbox, badge: "20" },
  { label: "Quotes", icon: FileText },
  { label: "Discussions", icon: FileText },
  { label: "Invoices", icon: Receipt },
  { label: "Payments", icon: Wallet },
  { label: "Follow-ups", icon: BellRing },
  { label: "Assistant", icon: Sparkles },
  { label: "Services", icon: PencilRuler },
  { label: "Quote library", icon: Package },
  { label: "Analytics", icon: BarChart3 },
];
