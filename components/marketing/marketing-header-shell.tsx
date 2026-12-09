"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, Menu, type LucideIcon } from "lucide-react";

import { resourceLinks } from "@/components/marketing/marketing-data";
import {
  MarketingMainNav,
  productLinks,
  resourceDetails,
} from "@/components/marketing/marketing-main-nav";
import {
  solutionHref,
  solutionLinks,
} from "@/components/marketing/solutions-data";
import { MarketingThemeToggle } from "@/components/marketing/marketing-theme-toggle";
import { useIsSelfHostedDeployment } from "@/components/providers/deployment-mode-provider";
import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

/** Shared nav-link class for the floating marketing header. */
const navLinkClass = "marketing-pw-nav-link";

/**
 * Fullscreen mobile nav row — same icon/title/description vocabulary as the
 * desktop dropdown cards (`MarketingMenuLink`), closing the sheet on navigate.
 */
function MobileNavLink({
  href,
  icon: Icon,
  title,
  description,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  description?: string;
}) {
  return (
    <SheetClose asChild>
      <Link
        href={href}
        className="flex items-start gap-3 rounded-lg px-3 py-2.5 outline-none transition-colors hover:bg-accent focus-visible:bg-accent"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-primary">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-sm font-semibold leading-snug text-foreground">
            {title}
          </span>
          {description ? (
            <span className="text-[13px] leading-snug text-muted-foreground">
              {description}
            </span>
          ) : null}
        </span>
      </Link>
    </SheetClose>
  );
}

type MarketingHeaderShellProps = {
  /** Auth-aware CTA cluster for desktop (rendered as a Suspense slot). */
  actions: ReactNode;
  /** Auth-aware CTA cluster for the mobile sheet footer. */
  mobileActions: ReactNode;
};

export function MarketingHeaderShell({
  actions,
  mobileActions,
}: MarketingHeaderShellProps) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const isSelfHosted = useIsSelfHostedDeployment();

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);

    update();
    window.addEventListener("scroll", update, { passive: true });

    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <div className="marketing-header-root">
      <div className="marketing-announcement">
        <Link className="marketing-announcement-link" href="/signup">
          <span className="inline-flex items-center bg-linear-to-r from-transparent from-80% to-primary-foreground/20 py-px pl-1">
            {isSelfHosted
              ? "Requo is ready to run in your own environment"
              : "Start free — send your first quote in minutes"}
            <span
              aria-hidden="true"
              className="-my-px ml-0.5 w-[1.5px] self-stretch bg-primary-foreground"
            />
          </span>
        </Link>
      </div>

      <div
        aria-hidden="true"
        className="marketing-nav-backdrop"
        data-state={navOpen ? "open" : "closed"}
      />

      <header className="marketing-header" data-scrolled={scrolled ? "true" : "false"}>
        <div className="marketing-pw-container">
          <div className="marketing-header-bar px-4 py-3 sm:px-6 lg:px-8 lg:py-5">
            <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-6">
              <div className="flex justify-self-start">
                <BrandMark subtitle={null} size="default" />
              </div>

              <nav
                aria-label="Main"
                className="hidden items-center gap-1 justify-self-center lg:flex"
              >
                <MarketingMainNav
                  onOpenChange={setNavOpen}
                  triggerClassName={navLinkClass}
                />
                {isSelfHosted ? null : (
                  <Link className={navLinkClass} href="/pricing">
                    Pricing
                  </Link>
                )}
              </nav>

              <div className="flex shrink-0 items-center justify-end gap-2 justify-self-end sm:gap-2.5">
                <div className="hidden items-center gap-2 sm:flex sm:gap-2.5">
                  {actions}
                </div>

                <div className="flex items-center gap-1 lg:hidden">
                  <Sheet onOpenChange={setOpen} open={open}>
                    <SheetTrigger asChild>
                      <Button
                        aria-label="Open navigation"
                        size="icon-sm"
                        variant="ghost"
                      >
                        <Menu />
                      </Button>
                    </SheetTrigger>
                    <SheetContent
                      className="w-[20rem] max-w-[calc(100vw-1.5rem)] max-sm:data-[side=right]:inset-0 max-sm:data-[side=right]:h-[100dvh] max-sm:data-[side=right]:w-full max-sm:data-[side=right]:max-w-none max-sm:data-[side=right]:rounded-none max-sm:data-[side=right]:border-0"
                      side="right"
                    >
                      <SheetHeader className="border-b border-[var(--overlay-divider)]">
                        <SheetTitle className="sr-only">Navigation</SheetTitle>
                        <BrandMark subtitle={null} size="default" />
                      </SheetHeader>

                      <SheetBody className="gap-1">
                        <div className="flex flex-col gap-0.5">
                          <p className="px-3 pb-1 text-[13px] font-medium leading-5 text-muted-foreground">
                            Product
                          </p>
                          {productLinks.map((link) => (
                            <MobileNavLink
                              description={link.description}
                              href={link.href}
                              icon={link.icon}
                              key={link.href}
                              title={link.label}
                            />
                          ))}
                          {isSelfHosted ? null : (
                            <SheetClose asChild>
                              <Link
                                className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                                href="/pricing"
                              >
                                Pricing
                              </Link>
                            </SheetClose>
                          )}
                        </div>

                        <div className="mt-4 flex flex-col gap-0.5">
                          <p className="px-3 pb-1 text-[13px] font-medium leading-5 text-muted-foreground">
                            Solutions
                          </p>
                          {solutionLinks.map((solution) => (
                            <MobileNavLink
                              description={solution.description}
                              href={solutionHref(solution.slug)}
                              icon={solution.icon}
                              key={solution.slug}
                              title={solution.title}
                            />
                          ))}
                        </div>

                        <div className="mt-4 flex flex-col gap-0.5">
                          <p className="px-3 pb-1 text-[13px] font-medium leading-5 text-muted-foreground">
                            Resources
                          </p>
                          {resourceLinks.map((link) => {
                            const details = resourceDetails[link.href] ?? {
                              description: "",
                              icon: FileText,
                            };
                            return (
                              <MobileNavLink
                                description={details.description || undefined}
                                href={link.href}
                                icon={details.icon}
                                key={link.href}
                                title={link.label}
                              />
                            );
                          })}
                        </div>

                        <div className="mt-4 border-t border-[var(--overlay-divider)] pt-3">
                          <MarketingThemeToggle />
                        </div>
                      </SheetBody>

                      {/* The sheet stays narrow at every breakpoint, so keep the
                          CTA stack full-width instead of the shared footer's row. */}
                      <SheetFooter className="flex-col gap-2.5 border-t border-[var(--overlay-divider)] sm:flex-col sm:[&>*]:w-full">
                        {mobileActions}
                      </SheetFooter>
                    </SheetContent>
                  </Sheet>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>
    </div>
  );
}
