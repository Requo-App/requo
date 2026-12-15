/** Marketing nav link catalogues: product links, resource details, and menu items. */
"use client";

import {
  BarChart3,
  BellRing,
  FileSignature,
  FileText,
  Inbox,
  Receipt,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import {
  type MarketingMenuItem,
} from "@/components/marketing/marketing-menu-link";
import { solutionHref } from "@/components/marketing/solutions-data";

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

export const productItems: MarketingMenuItem[] = [
  {
    href: "/features/inquiries",
    icon: "chatgptShopping",
    title: "Inquiries",
    description: "Capture requests from forms, email, and DMs.",
  },
  {
    href: "/features/quotes",
    icon: "factCheck",
    title: "Quotes",
    description: "Send scoped quotes customers can accept.",
  },
  {
    href: "/features/follow-ups",
    icon: "liveSessions",
    title: "Follow-ups",
    description: "Nudge open quotes before they go cold.",
  },
  {
    href: "/features/ai",
    icon: "contentAgents",
    title: "AI drafting",
    description: "Drafts grounded in your pricing and past work.",
    badge: "New",
  },
  {
    href: "/features/invoices",
    icon: "promptVolumes",
    title: "Invoices",
    description: "Convert accepted quotes and track payments.",
  },
  {
    href: "/features/analytics",
    icon: "agentAnalytics",
    title: "Analytics",
    description: "See where opportunities get stuck.",
  },
];

export const solutionItems: MarketingMenuItem[] = [
  {
    href: solutionHref("contractors-home-services"),
    icon: "brands",
    title: "Contractors & Home Services",
    description: "Remodels, repairs, and installs quoted from site facts.",
  },
  {
    href: solutionHref("creative-marketing"),
    icon: "marketingTeams",
    title: "Creative & Marketing",
    description: "Briefs, references, and deliverables priced as one project.",
  },
  {
    href: solutionHref("professional-it-services"),
    icon: "seoProfessionals",
    title: "Professional & IT Services",
    description: "Discovery turned into a scoped, phased proposal.",
  },
  {
    href: solutionHref("photo-video"),
    icon: "videoLibrary",
    title: "Photo & Video",
    description: "Dates, coverage, and deliverables approved as one package.",
  },
  {
    href: solutionHref("events-rentals"),
    icon: "events",
    title: "Events & Rentals",
    description: "Guest counts, services, and change orders on one record.",
  },
  {
    href: solutionHref("custom-fabrication-signage"),
    icon: "apiMcp",
    title: "Custom Fabrication & Signage",
    description: "Specs, artwork, and finishing options quoted line by line.",
  },
];

/* Left region, rendered as a two-column grid. */
export const resourceItems: MarketingMenuItem[] = [
  {
    href: "/guides/inquiry-to-accepted-quote",
    icon: "blog",
    title: "Guide",
    description: "From first inquiry to an accepted quote.",
  },
  {
    href: "/compare/spreadsheets",
    icon: "geoPlatformsCompared",
    title: "Requo vs. spreadsheets",
    description: "When a spreadsheet stops being enough.",
  },
  {
    href: "/compare/job-management-software",
    icon: "dataReports",
    title: "Requo vs. job-management software",
    description: "When you need quotes and follow-up, not dispatch.",
  },
  {
    href: "/pricing",
    icon: "promptVolumes",
    title: "Pricing",
    description: "Plans for service businesses of every size.",
  },
  {
    href: "/help",
    icon: "contactUs",
    title: "Help & support",
    description: "Guides and answers for your workspace.",
  },
];

export const companyItems: MarketingMenuItem[] = [
  {
    href: "/about",
    icon: "aboutUs",
    title: "About us",
    description: "The team and story behind Requo.",
  },
  {
    href: "/help",
    icon: "contactUs",
    title: "Contact us",
    description: "Get in touch with our team.",
  },
  {
    href: "/security",
    icon: "factCheck",
    title: "Security",
    description: "How Requo protects your data.",
  },
];

/**
 * Primitive trigger (not the shadcn wrapper): the wrapper always appends
 * its own chevron, which breaks `asChild` composition (`Children.only`).
 * Same Radix state machine, identical UI.
 */
