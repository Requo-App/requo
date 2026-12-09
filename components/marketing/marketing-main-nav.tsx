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

const defaultTriggerClass = "marketing-pw-nav-link";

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
const productItems: MarketingMenuItem[] = [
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

const solutionItems: MarketingMenuItem[] = [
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
const resourceItems: MarketingMenuItem[] = [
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

const companyItems: MarketingMenuItem[] = [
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
function NavTrigger({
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

type MenuValue = "product" | "solutions" | "resources";

function PanelFooter({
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

function SolutionPromo({ title }: { title: string }) {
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
export function MarketingMainNav({
  triggerClassName,
  onOpenChange,
}: {
  triggerClassName?: string;
  onOpenChange?: (open: boolean) => void;
}) {
  const [value, setValue] = useState("");
  const panelRefs = useRef<Partial<Record<MenuValue, HTMLDivElement | null>>>(
    {},
  );

  const focusFirstItem = useCallback((menu: MenuValue) => {
    window.requestAnimationFrame(() => {
      panelRefs.current[menu]?.querySelector<HTMLAnchorElement>("a")?.focus();
    });
  }, []);

  /**
   * Radix opens on ArrowDown only once a trigger is already open. Opening from
   * a closed root is ours: set the controlled value, then move focus into the
   * freshly mounted panel on the next frame.
   */
  const openFromKeyboard = useCallback(
    (menu: MenuValue) => {
      if (value === menu) {
        return false;
      }

      setValue(menu);
      focusFirstItem(menu);
      return true;
    },
    [focusFirstItem, value],
  );

  const setPanelRef =
    (menu: MenuValue) => (node: HTMLDivElement | null) => {
      panelRefs.current[menu] = node;
    };

  /*
   * Radix's internal 150ms hover-close fires even while the pointer is still
   * crossing the gap between a trigger and the panel, which closed the menu
   * mid-traverse. Keep the menu open while the pointer is anywhere inside the
   * nav (trigger, gap, or panel) and close from the root's pointer-leave
   * instead, with the same 150ms delay.
   */
  const pointerInsideRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearCloseTimer, [clearCloseTimer]);

  useEffect(() => {
    onOpenChange?.(value !== "");
  }, [onOpenChange, value]);

  const handleValueChange = useCallback((next: string) => {
    if (next === "" && pointerInsideRef.current) {
      return;
    }

    setValue(next);
  }, []);

  /**
   * Trigger clicks close directly: Radix's own toggle would arrive at
   * `handleValueChange` as an internal dismiss, which the pointer-inside guard
   * above swallows, and waiting on it also made the close depend on the event
   * order. Closing here keeps the click path deterministic.
   */
  const closeMenu = useCallback(() => setValue(""), []);

  const handlePointerEnter = useCallback(
    (event: ReactPointerEvent) => {
      if (event.pointerType !== "mouse") {
        return;
      }

      pointerInsideRef.current = true;
      clearCloseTimer();
    },
    [clearCloseTimer],
  );

  const handlePointerLeave = useCallback(
    (event: ReactPointerEvent) => {
      if (event.pointerType !== "mouse") {
        return;
      }

      pointerInsideRef.current = false;
      clearCloseTimer();
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        setValue("");
      }, 150);
    },
    [clearCloseTimer],
  );

  return (
    <NavigationMenu
      delayDuration={100}
      onBlur={(event) => {
        if (value === "") {
          return;
        }

        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) {
          return;
        }

        // Radix dismisses on focus-out, but the hover-close guard above would
        // swallow that dismiss while the pointer happens to rest inside the
        // nav. Close here so tabbing out never leaves the panel open.
        setValue("");
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || value === "") {
          return;
        }

        // Radix's DismissableLayer listens in the document capture phase, so it
        // has already returned focus to the trigger and asked to close by the
        // time this runs. Close directly: the hover-close guard would ignore
        // that internal dismiss while the pointer is still inside the nav.
        setValue("");
      }}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onValueChange={handleValueChange}
      value={value}
      viewportClassName="marketing-nav-panel"
    >
      <NavigationMenuList>
        <NavigationMenuItem value="product">
          <NavTrigger
            onArrowDown={() => openFromKeyboard("product")}
            onRequestClose={closeMenu}
            open={value === "product"}
            triggerClassName={triggerClassName}
          >
            Product
          </NavTrigger>
          <NavigationMenuContent className="w-[42.5rem] max-w-[calc(100vw-2rem)] px-1 pt-1 pb-1.5 md:w-[42.5rem]">
            <div className="relative" ref={setPanelRef("product")}>
              <div className="marketing-nav-card">
                <span className="marketing-nav-label">Product</span>
                <MarketingMenuList
                  className="grid grid-cols-2"
                  items={productItems}
                  onNavigate={closeMenu}
                />
              </div>
              <PanelFooter href="/features/ai" linkLabel="view all integrations">
                Connect Requo to ChatGPT, Claude, API, MCP and Slack
              </PanelFooter>
            </div>
          </NavigationMenuContent>
        </NavigationMenuItem>

        <NavigationMenuItem value="solutions">
          <NavTrigger
            onArrowDown={() => openFromKeyboard("solutions")}
            onRequestClose={closeMenu}
            open={value === "solutions"}
            triggerClassName={triggerClassName}
          >
            Solutions
          </NavTrigger>
          <NavigationMenuContent className="w-[42.5rem] max-w-[calc(100vw-2rem)] px-1 pt-1 pb-1.5 md:w-[42.5rem]">
            <div
              className="grid grid-cols-[minmax(18rem,1fr)_18rem] gap-1"
              ref={setPanelRef("solutions")}
            >
              <div className="marketing-nav-card">
                <span className="marketing-nav-label">Solutions</span>
                <MarketingMenuList
                  className="grid"
                  items={solutionItems}
                  onNavigate={closeMenu}
                />
              </div>
              <div className="flex flex-col gap-1">
                <SolutionPromo title="See how service teams win with Requo" />
                <SolutionPromo title="From first inquiry to accepted quote" />
              </div>
            </div>
          </NavigationMenuContent>
        </NavigationMenuItem>

        <NavigationMenuItem value="resources">
          <NavTrigger
            onArrowDown={() => openFromKeyboard("resources")}
            onRequestClose={closeMenu}
            open={value === "resources"}
            triggerClassName={triggerClassName}
          >
            Resources
          </NavTrigger>
          <NavigationMenuContent className="w-[56.5rem] max-w-[calc(100vw-2rem)] px-1 pt-1 pb-1.5 md:w-[56.5rem]">
            <div className="relative" ref={setPanelRef("resources")}>
              <div className="marketing-nav-card grid grid-cols-3">
                <div className="col-span-2">
                  <span className="marketing-nav-label">Resources</span>
                  <MarketingMenuList
                    className="grid grid-cols-2"
                    items={resourceItems}
                    onNavigate={closeMenu}
                  />
                </div>
                <div>
                  <span className="marketing-nav-label">Company</span>
                  <MarketingMenuList
                    className="grid"
                    items={companyItems}
                    onNavigate={closeMenu}
                  />
                </div>
              </div>
              <PanelFooter
                dot
                href="/guides/inquiry-to-accepted-quote"
                linkLabel="view live sessions"
              >
                Join our live sessions on AI search and GEO with the Requo team
              </PanelFooter>
            </div>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  );
}
