"use client";

/** Capture card mock: typed AI triage run with counting stats. */

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Inbox,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
} from "motion/react";

import { cn } from "@/lib/utils";

import {
  Caret,
  renderParagraph,
  useIsActive,
} from "./why-requo-graphics-shared";
import {
  agentJobs,
  nextJob,
  typedLength,
} from "./why-requo-graphics-capture-data";
import {
  AgentStats,
  StepRow,
} from "./why-requo-graphics-capture-stats";

export function CaptureGraphic() {
  const rootRef = useRef<HTMLDivElement>(null);
  const active = useIsActive(rootRef);
  const [jobIndex, setJobIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(-1);
  const [typedCount, setTypedCount] = useState(0);

  const job = agentJobs[jobIndex];
  const totalChars = typedLength(job);
  const complete = stepIndex >= job.steps.length && typedCount >= totalChars;

  useEffect(() => {
    if (!active || stepIndex >= job.steps.length) {
      return;
    }
    const timer = window.setTimeout(
      () => setStepIndex((current) => current + 1),
      stepIndex === -1 ? 400 : 1700,
    );
    return () => window.clearTimeout(timer);
  }, [active, job.steps.length, stepIndex]);

  useEffect(() => {
    if (!active || stepIndex < 1 || typedCount >= totalChars) {
      return;
    }
    const timer = window.setTimeout(() => setTypedCount((count) => count + 1), 24);
    return () => window.clearTimeout(timer);
  }, [active, stepIndex, totalChars, typedCount]);

  useEffect(() => {
    if (!complete) {
      return;
    }
    const timer = window.setTimeout(() => {
      setTypedCount(0);
      setStepIndex(0);
      setJobIndex(nextJob);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [complete]);

  const headingCount = Math.min(typedCount, job.heading.length);
  const paragraphCount = typedCount - job.heading.length;
  const hasParagraph = paragraphCount > 0;

  return (
    <div aria-hidden="true" className="relative h-[22rem] text-xs" ref={rootRef} translate="no">
      <div className="why-graphic-fade-top absolute -top-7 right-0 bottom-0 left-2 pt-7 pr-6 pl-4">
        <div className="relative h-full space-y-2.5 overflow-hidden rounded-xl bg-illustration p-3 text-[10px] leading-4 shadow-md ring-1 ring-border-illustration">
          <div className="why-graphic-skeleton space-y-1.5">
            <div className="truncate font-semibold text-[11px] why-ink-strong">
              {job.pageTitle}
            </div>
            <div className="h-1.5 rounded-full bg-foreground/14 w-11/12" />
            <div className="h-1.5 rounded-full bg-foreground/14 w-3/4" />
          </div>

          <div
            className={cn(
              "relative -mx-1 px-1 py-0.5 transition-colors duration-300",
              hasParagraph && "why-typing-row",
            )}
          >
            <div className="relative min-h-4 font-semibold text-[11px] why-ink-link-strong">
              {job.heading.slice(0, headingCount)}
              {headingCount < job.heading.length ? <Caret /> : null}
            </div>
            {hasParagraph ? (
              <p className="relative mt-1 why-ink-link">
                {renderParagraph(job.paragraph, paragraphCount)}
                {paragraphCount <
                job.paragraph.reduce((total, part) => total + part.text.length, 0) ? (
                  <Caret />
                ) : null}
              </p>
            ) : null}
          </div>

          <div className="why-graphic-skeleton space-y-1.5">
            <div className="h-1.5 rounded-full bg-foreground/14 w-5/6" />
            <div className="h-1.5 rounded-full bg-foreground/14 w-2/3" />
          </div>
          <div className="why-graphic-skeleton space-y-1.5">
            <div className="h-1.5 rounded-full bg-foreground/14 w-11/12" />
            <div className="h-1.5 rounded-full bg-foreground/14 w-4/5" />
            <div className="h-1.5 rounded-full bg-foreground/14 w-1/2" />
          </div>
          <div className="why-graphic-skeleton space-y-1.5">
            <div className="h-1.5 rounded-full bg-foreground/14 w-5/6" />
            <div className="h-1.5 rounded-full bg-foreground/14 w-11/12" />
            <div className="h-1.5 rounded-full bg-foreground/14 w-3/4" />
            <div className="h-1.5 rounded-full bg-foreground/14 w-2/3" />
          </div>
          <div className="why-graphic-skeleton space-y-1.5">
            <div className="h-1.5 rounded-full bg-foreground/14 w-11/12" />
            <div className="h-1.5 rounded-full bg-foreground/14 w-4/5" />
            <div className="h-1.5 rounded-full bg-foreground/14 w-3/5" />
          </div>
        </div>
      </div>

      <div className="why-graphic-fade-front absolute -right-4 -bottom-4 z-10 w-[88%] pt-8 pl-8">
        <div className="rounded-2xl why-surface-soft p-1 shadow-xl ring-1 ring-border/60">
          <div className="flex items-center gap-2 px-2.5 pt-1.5 pb-2.5 text-[10px]">
            <span className="flex size-3.5 items-center justify-center">
              {complete ? (
                <Check aria-hidden="true" className="size-3.5 why-ink-success" />
              ) : (
                <span aria-hidden="true" className="text-[0.875rem]">
                  ⠋
                </span>
              )}
              <span className="sr-only" role="status">
                {complete ? "Triage complete" : "AI triage running"}
              </span>
            </span>
            <span className="font-medium text-foreground/80">AI triage agent</span>
            <span className="rounded-full bg-foreground/6 px-1.5 py-px text-foreground/50">
              2 workers
            </span>
          </div>
          <div className="divide-y divide-border/60 rounded-xl why-surface-panel pb-6 shadow-xs ring-1 ring-border/60">
            <div className="flex px-3.5 py-4">
              <div className="relative h-[30px] min-w-0 flex-1 overflow-hidden">
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.div
                    animate={{ opacity: 1, y: 0 }}
                    className="relative h-[30px]"
                    exit={{ opacity: 0, y: -10 }}
                    initial={{ opacity: 0, y: 10 }}
                    key={`${jobIndex}-${stepIndex}`}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                  >
                    {stepIndex >= job.steps.length ? (
                      <>
                        <div className="truncate text-foreground">Triage complete</div>
                        <div className="mt-0.5 truncate text-[10px] text-foreground/50">
                          {job.summary}
                        </div>
                      </>
                    ) : stepIndex < 0 ? (
                      <div className="flex min-w-0 items-center gap-1.5">
                        <Inbox aria-hidden="true" className="size-3 shrink-0 text-foreground/50" />
                        <span className="why-graphic-shimmer truncate text-foreground">
                          Watching for new requests…
                        </span>
                      </div>
                    ) : (
                      <StepRow active={active} step={job.steps[stepIndex]} />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
            <AgentStats active={active} progress={typedCount / totalChars} stats={job.stats} />
          </div>
        </div>
      </div>
    </div>
  );
}

