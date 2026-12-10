/** Marketing nav link catalogues: product links, resource details, and menu items. */
"use client";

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

export const defaultTriggerClass = "marketing-pw-nav-link";

export const productLinks = [
  {
    href: "/features/inquiries",
    label: "Inquiry",
    description: "Capture requests from forms, email, and DMs.",
    icon: Inbox,
  },
  {
    href: "/features/quotes",
    label: "Quote",
    description: "Send scoped quotes customers can accept.",
    icon: FileSignature,
  },
  {
    href: "/features/follow-ups",
    label: "Follow-up",
    description: "Nudge open quotes before they go cold.",
    icon: BellRing,
  },
  {
    href: "/features/ai",
    label: "AI",
    description: "Drafts grounded in your pricing and past work.",
    icon: Sparkles,
    badge: "New",
  },
  {
    href: "/features/invoices",
    label: "Invoice",
    description: "Convert accepted quotes and track payments.",
    icon: Receipt,
  },
  {
    href: "/features/analytics",
    label: "Analytics",
    description: "See where opportunities get stuck.",
    icon: BarChart3,
  },
] as const;

export const resourceDetails: Record<string, { description: string; icon: typeof FileText }> = {
  "/about": {
    description: "What Requo is and who it fits.",
    icon: FileText,
  },
  "/security": {
    description: "How Requo protects your data.",
    icon: ShieldCheck,
  },
  "/privacy": {
    description: "How Requo collects and protects data.",
    icon: FileText,
  },
  "/terms": {
    description: "The rules for using Requo.",
    icon: FileSignature,
  },
  "/refund-policy": {
    description: "Cancellations and refund eligibility.",
    icon: Receipt,
  },
};

/*
 * Desktop hovercard content mirrors the reference card one-to-one: same item
 * order, duotone icons, descriptions, badges, and footer links. Only the brand
 * name changes, and every icon resolves to the Requo primary colour.
 */
export const productItems: MarketingMenuItem[] = [
  {
    href: "/features/analytics",
    icon: "promptTracking",
    title: "Prompt Tracking",
    description: "Track your brand mentions in AI search engines",
  },
  {
    href: "/features/analytics",
    icon: "promptVolumes",
    title: "Prompt Volumes",
    description: "See the prompts your customers actually ask",
  },
  {
    href: "/features/inquiries",
    icon: "chatgptShopping",
    title: "ChatGPT Shopping",
    description: "Track your brand mentions in ChatGPT Shopping",
  },
  {
    href: "/features/analytics",
    icon: "agentAnalytics",
    title: "Agent Analytics",
    description: "See how AI agents crawl your website",
  },
  {
    href: "/features/inquiries",
    icon: "redditMarketing",
    title: "Reddit Marketing",
    description: "See how Reddit impacts your AI search visibility",
  },
  {
    href: "/features/ai",
    icon: "factCheck",
    title: "Fact Check",
    description: "Verify what AI says about your brand",
    badge: "New",
  },
  {
    href: "/features/ai",
    icon: "contentAgents",
    title: "Content Agents",
    description: "Generate content for your website",
  },
  {
    href: "/features/ai",
    icon: "apiMcp",
    title: "API and MCP",
    description: "Integrate Requo into your application",
    external: true,
  },
];

export const solutionItems: MarketingMenuItem[] = [
  {
    href: solutionHref("contractors-home-services"),
    icon: "brands",
    title: "Brands",
    description: "AI search visibility for brands",
  },
  {
    href: solutionHref("professional-it-services"),
    icon: "seoProfessionals",
    title: "SEO Professionals",
    description: "Solutions for SEO professionals",
  },
  {
    href: solutionHref("creative-marketing"),
    icon: "marketingTeams",
    title: "Marketing Teams",
    description: "Get your brand recommended by AI search",
  },
  {
    href: solutionHref("events-rentals"),
    icon: "agencies",
    title: "Agencies",
    description: "Manage multiple clients with our agency solutions",
  },
];

/* Left region, rendered as a two-column grid in reference DOM order. */
export const resourceItems: MarketingMenuItem[] = [
  {
    href: "/guides/inquiry-to-accepted-quote",
    icon: "blog",
    title: "Blog",
    description: "Latest insights on GEO and AI search optimization",
  },
  {
    href: "/about",
    icon: "academy",
    title: "Academy",
    description: "Courses and guides for AI SEO and GEO",
  },
  {
    href: "/about",
    icon: "freeTools",
    title: "Free Tools",
    description: "Free tools to optimize your business for AI search",
  },
  {
    href: "/about",
    icon: "dataReports",
    title: "Data Reports",
    description: "Public GEO & AI SEO datasets and reports",
  },
  {
    href: "/about",
    icon: "events",
    title: "Events",
    description: "Upcoming events Requo is attending",
  },
  {
    href: "/about",
    icon: "videoLibrary",
    title: "Video library",
    description: "Webinars, keynotes and panel discussions",
  },
  {
    href: "/about",
    icon: "liveSessions",
    title: "Live Sessions",
    description: "Live sessions on AI search and GEO with our team",
  },
  {
    href: "/about",
    icon: "geoPlatformsCompared",
    title: "GEO platforms compared",
    description: "Compare the best GEO and AI visibility",
  },
  {
    href: "/about",
    icon: "partners",
    title: "Partners",
    description: "Requo Partners",
  },
  {
    href: "/features/ai",
    icon: "apiDocumentation",
    title: "API documentation",
    description: "Build on Requo with our API and MCP",
  },
];

export const companyItems: MarketingMenuItem[] = [
  {
    href: "/about",
    icon: "contactUs",
    title: "Contact us",
    description: "Get in touch with our team",
  },
  {
    href: "/about",
    icon: "aboutUs",
    title: "About us",
    description: "The team and story behind the platform",
  },
  {
    href: "/about",
    icon: "careers",
    title: "Careers",
    description: "Join us and shape the future of AI search",
    badge: "We are hiring!",
  },
  {
    href: "/about",
    icon: "changelog",
    title: "Changelog",
    description: "New features and product updates",
  },
];

/**
 * Primitive trigger (not the shadcn wrapper): the wrapper always appends
 * its own chevron, which breaks `asChild` composition (`Children.only`).
 * Same Radix state machine, identical UI.
 */
