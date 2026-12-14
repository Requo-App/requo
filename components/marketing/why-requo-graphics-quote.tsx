"use client";

/** Quote card mock: rotating claim checks with highlighted source evidence. */

import { useEffect, useRef, useState } from "react";
import {
  CircleCheck,
  FileText,
  Search,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
} from "motion/react";

import { cn } from "@/lib/utils";

import {
  useIsActive,
} from "./why-requo-graphics-shared";

type ClaimCheck = {
  claim: string;
  share: string;
  verified: boolean;
  reason: string;
  sources: { url: string; before: string; match: string; after: string }[];
};

const claimChecks: ClaimCheck[] = [
  {
    claim: "Requo includes job scheduling",
    share: "4.1%",
    verified: false,
    reason: "Requo stops at the invoice. Scheduling and dispatch are outside its scope.",
    sources: [
      {
        url: "requo.app/pricing",
        before: "",
        match: "inquiry → invoice",
        after: " workflow",
      },
      {
        url: "help.requo.app/workflow",
        before: "Requo tracks ",
        match: "quotes, invoices, and manual payments",
        after: ".",
      },
    ],
  },
  {
    claim: "Every accepted quote becomes an invoice",
    share: "9.8%",
    verified: true,
    reason: "Accepted quotes stay connected to the inquiry and convert in one step.",
    sources: [
      {
        url: "help.requo.app/invoices",
        before: "Convert an accepted quote into an invoice in ",
        match: "one step",
        after: ".",
      },
      {
        url: "requo.app/features",
        before: "",
        match: "Send it by email",
        after: " and track manual payments.",
      },
    ],
  },
  {
    claim: "Requo charges customers automatically",
    share: "6.7%",
    verified: false,
    reason: "Payments are recorded manually; Requo never processes a charge.",
    sources: [
      {
        url: "help.requo.app/payments",
        before: "Requo records ",
        match: "manual payments",
        after: " through to paid.",
      },
      {
        url: "requo.app/pricing",
        before: "Plans are billed per business. ",
        match: "Requo does not process payments",
        after: ".",
      },
    ],
  },
  {
    claim: "AI drafts use your pricing library",
    share: "12.4%",
    verified: true,
    reason: "Drafts pull from saved services, past quotes, and your business knowledge.",
    sources: [
      {
        url: "help.requo.app/ai-drafts",
        before: "AI pulls line items from your ",
        match: "pricing library",
        after: " and past quotes.",
      },
      {
        url: "requo.app/features",
        before: "You review every ",
        match: "draft before sending",
        after: ".",
      },
    ],
  },
];

function HighlightedSource({
  isActive,
  delay,
  source,
}: {
  isActive: boolean;
  delay: number;
  source: ClaimCheck["sources"][number];
}) {
  return (
    <div className="rounded-md why-surface-panel px-3 py-2.5 ring-1 ring-border/60">
      <div className="font-mono text-[10px] why-ink-faint">{source.url}</div>
      <p className="mt-1 why-ink-muted text-xs leading-relaxed">
        {source.before}
        <span className="relative">
          <motion.span
            animate={{ clipPath: isActive ? "inset(0 0% 0 0)" : "inset(0 100% 0 0)" }}
            aria-hidden="true"
            className="why-graphic-highlight absolute -inset-x-0.5 inset-y-0 rounded-sm"
            initial={false}
            transition={{ duration: 0.6, ease: [0.65, 0, 0.35, 1], delay }}
          />
          <span className="relative font-medium why-ink-strong">{source.match}</span>
        </span>
        {source.after}
      </p>
    </div>
  );
}

export function QuoteGraphic() {
  const rootRef = useRef<HTMLDivElement>(null);
  const active = useIsActive(rootRef);
  const [claimIndex, setClaimIndex] = useState(0);

  useEffect(() => {
    if (!active) {
      return;
    }
    const interval = window.setInterval(() => setClaimIndex((index) => index + 1), 3200);
    return () => window.clearInterval(interval);
  }, [active]);

  const current = claimChecks[claimIndex % claimChecks.length];

  return (
    <div
      aria-hidden="true"
      className="relative -mr-3 -mb-5 h-[23.25rem] overflow-hidden sm:-mr-4 sm:-mb-6 sm:h-[23.5rem]"
      ref={rootRef}
    >
      <div className="why-graphic-fade-right absolute inset-0 pl-8">
        <div className="h-[calc(100%+2rem)] w-[26rem]">
          <div
            className={cn(
              "relative flex h-full flex-col overflow-hidden rounded-2xl p-1 shadow-xl ring-1 ring-border/60",
              current.verified ? "why-claim-frame--verified" : "why-claim-frame--inaccurate",
            )}
          >
            <div
              aria-hidden="true"
              className={cn(
                "why-claim-wash--verified absolute inset-0 transition-opacity duration-500",
                current.verified ? "opacity-100" : "opacity-0",
              )}
            />
            <div
              aria-hidden="true"
              className={cn(
                "why-claim-wash--inaccurate absolute inset-0 transition-opacity duration-500",
                current.verified ? "opacity-0" : "opacity-100",
              )}
            />
            <div
              className={cn(
                "relative flex h-[34px] shrink-0 items-center overflow-hidden px-4 font-medium text-sm transition-colors duration-500",
                current.verified ? "why-claim-header--verified" : "why-claim-header--inaccurate",
              )}
            >
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-2"
                  exit={{ opacity: 0, y: -10 }}
                  initial={{ opacity: 0, y: 10 }}
                  key={current.verified ? "verified" : "inaccurate"}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                >
                  {current.verified ? (
                    <CircleCheck aria-hidden="true" className="size-4" />
                  ) : (
                    <FileText aria-hidden="true" className="size-4" />
                  )}
                  {current.verified ? "Verified claim" : "Inaccurate claim"}
                </motion.span>
              </AnimatePresence>
            </div>
            <div className="relative grid flex-1 content-start rounded-xl why-surface-panel p-5 pb-10 shadow-xs ring-1 ring-border/60">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.div
                  animate={{ opacity: 1, y: 0 }}
                  className="[grid-area:1/1]"
                  exit={{ opacity: 0, y: -10 }}
                  initial={{ opacity: 0, y: 8 }}
                  key={current.claim}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                >
                  <p className="font-medium text-base why-ink-strong">{current.claim}</p>
                  <p className="mt-1 why-ink-muted text-sm">
                    {current.share} of responses mention this claim
                  </p>
                  <div className="mt-5 rounded-lg why-surface-subtle p-4 ring-1 ring-border/60">
                    <div className="flex items-center gap-1.5 font-medium why-ink-strong text-xs">
                      <Search aria-hidden="true" className="size-3.5" />
                      Check
                    </div>
                    <p className="mt-1.5 why-ink-muted text-sm leading-relaxed">{current.reason}</p>
                    <div className="why-graphic-skeleton mt-3 space-y-2">
                      {current.sources.map((source, index) => (
                        <HighlightedSource
                          delay={0.4 + 0.35 * index}
                          isActive={active}
                          key={source.url}
                          source={source}
                        />
                      ))}
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
