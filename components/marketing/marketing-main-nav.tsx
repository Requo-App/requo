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
import {
  companyItems,
  defaultTriggerClass,
  productItems,
  resourceDetails,
  resourceItems,
  solutionItems,
} from "./marketing-main-nav-data";
import {
  NavTrigger,
  PanelFooter,
  SolutionPromo,
  type MenuValue,
} from "./marketing-main-nav-panels";

export {
  productLinks,
  resourceDetails,
} from "./marketing-main-nav-data";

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

