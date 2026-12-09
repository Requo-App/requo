"use client";

/** Capture card mock: typed AI triage run with counting stats. */

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  Check,
  CircleCheck,
  Clock3,
  FileText,
  Inbox,
  Mail,
  Search,
  Send,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import {
  AnimatePresence,
  animate,
  motion,
} from "motion/react";

import { cn } from "@/lib/utils";

import {
  Caret,
  renderParagraph,
  useIsActive,
  type ParagraphPart,
} from "./why-requo-graphics-shared";
type AgentStep = {
  icon: LucideIcon;
  runningLabel: string;
  doneLabel: ReactNode;
  result: ReactNode;
};

type AgentJob = {
  pageTitle: string;
  heading: string;
  paragraph: ParagraphPart[];
  removed?: string;
  steps: AgentStep[];
  stats: {
    new: [number, number];
    reply: [number, number];
    ready: [number, number];
  };
  summary: string;
};

const agentJobs: AgentJob[] = [
  {
    pageTitle: "Inquiry inbox",
    heading: "Every request in one place",
    paragraph: [
      { text: "See who asked, " },
      { text: "what they need", className: "why-ink-link" },
      { text: ", and when to reply." },
    ],
    removed: "Customers wait two days for a first reply.",
    steps: [
      {
        icon: Mail,
        runningLabel: "Reading new inquiry…",
        doneLabel: "Read Sarah Jenkins’ request",
        result: "Kitchen remodel · 12–18k budget",
      },
      {
        icon: Search,
        runningLabel: "Checking for duplicates…",
        doneLabel: "No duplicates found",
        result: "New customer",
      },
      {
        icon: FileText,
        runningLabel: "Extracting the scope…",
        doneLabel: "Scope captured",
        result: "3 line items ready to quote",
      },
      {
        icon: Sparkles,
        runningLabel: "Drafting the next step…",
        doneLabel: "Draft ready for review",
        result: "Reply in 12 minutes",
      },
    ],
    stats: { new: [2, 14], reply: [120, 18], ready: [3, 120] },
    summary: "4 steps · 3 line items · 1 draft",
  },
  {
    pageTitle: "Quote library",
    heading: "Quote from what you already know",
    paragraph: [
      { text: "AI matches your " },
      { text: "pricing library", className: "why-ink-link" },
      { text: " and past quotes, then you review." },
    ],
    removed: "Rebuilding the same scope every time.",
    steps: [
      {
        icon: Inbox,
        runningLabel: "Opening the request…",
        doneLabel: "Opened kitchen remodel inquiry",
        result: "2 files attached",
      },
      {
        icon: FileText,
        runningLabel: "Matching saved services…",
        doneLabel: "Matched 3 saved services",
        result: "Cabinet refacing · counters ·install",
      },
      {
        icon: Sparkles,
        runningLabel: "Drafting line items…",
        doneLabel: "Draft created",
        result: "You approve every price",
      },
      {
        icon: Send,
        runningLabel: "Preparing the quote…",
        doneLabel: "Quote link ready",
        result: "Sent in 9 minutes",
      },
    ],
    stats: { new: [5, 18], reply: [96, 9], ready: [11, 640] },
    summary: "3 services matched · 1 quote reviewed",
  },
  {
    pageTitle: "Follow-up queue",
    heading: "Nothing goes quiet after the quote",
    paragraph: [
      { text: "Reminders and " },
      { text: "automatic follow-ups", className: "why-ink-link" },
      { text: " keep the job moving." },
    ],
    removed: "Good leads go cold without a reminder.",
    steps: [
      {
        icon: Clock3,
        runningLabel: "Checking quote status…",
        doneLabel: "Quote viewed twice",
        result: "Customer opened it yesterday",
      },
      {
        icon: Mail,
        runningLabel: "Scheduling a follow-up…",
        doneLabel: "Follow-up scheduled",
        result: "Tomorrow at 9:00 AM",
      },
      {
        icon: CircleCheck,
        runningLabel: "Watching for acceptance…",
        doneLabel: "Accepted and connected",
        result: "Invoice ready in one step",
      },
      {
        icon: Sparkles,
        runningLabel: "Updating the record…",
        doneLabel: "Record updated",
        result: "Payment marked as manual",
      },
    ],
    stats: { new: [8, 32], reply: [48, 6], ready: [7, 310] },
    summary: "2 views · 1 follow-up · 1 accepted",
  },
];

function nextJob(index: number) {
  return (index + 1) % agentJobs.length;
}

function typedLength(job: AgentJob) {
  return (
    job.heading.length +
    job.paragraph.reduce((total, part) => total + part.text.length, 0)
  );
}

function AnimatedNumber({
  from,
  to,
  active,
  format = (value) => Math.round(value).toString(),
}: {
  from: number;
  to: number;
  active: boolean;
  format?: (value: number) => string;
}) {
  const [value, setValue] = useState(from);

  useEffect(() => {
    if (!active) {
      setValue(from);
      return;
    }

    const controls = animate(from, to, {
      duration: 0.8,
      ease: "easeOut",
      onUpdate: setValue,
    });

    return () => controls.stop();
  }, [active, from, to]);

  return <>{format(value)}</>;
}

function StepRow({ step, active }: { step: AgentStep; active: boolean }) {
  const [done, setDone] = useState(false);
  const Icon = step.icon;

  useEffect(() => {
    if (!active) {
      return;
    }
    const timer = window.setTimeout(() => setDone(true), 800);
    return () => window.clearTimeout(timer);
  }, [active]);

  return (
    <div className="flex px-3.5 py-4">
      <div className="relative h-[30px] min-w-0 flex-1 overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            animate={{ opacity: 1, y: 0 }}
            className="flex min-w-0 items-center gap-1.5"
            exit={{ opacity: 0, y: -10 }}
            initial={{ opacity: 0, y: 10 }}
            key={done ? "done" : "running"}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            <Icon aria-hidden="true" className="size-3 shrink-0 text-foreground/50" />
            <span className="truncate text-foreground">
              {done ? (
                step.doneLabel
              ) : (
                <span className="why-graphic-shimmer">{step.runningLabel}</span>
              )}
            </span>
          </motion.div>
        </AnimatePresence>
        <motion.div
          animate={{ opacity: done ? 1 : 0 }}
          className="mt-0.5 truncate text-[10px] text-foreground/50"
          initial={false}
          transition={{ duration: 0.3 }}
        >
          {step.result}
        </motion.div>
      </div>
    </div>
  );
}

function AgentStats({
  progress,
  stats,
  active,
}: {
  progress: number;
  stats: AgentJob["stats"];
  active: boolean;
}) {
  const interpolate = ([from, to]: [number, number]) => from + (to - from) * progress;

  return (
    <div className="flex divide-x divide-border/60">
      <div className="min-w-0 flex-1 px-3.5 py-4">
        <div className="flex items-center gap-1 text-[10px] text-foreground/50">
          <Inbox aria-hidden="true" className="size-2.5 shrink-0" />
          New inquiries
        </div>
        <div className="mt-0.5 flex items-center gap-1 font-semibold text-[12px] why-ink-strong tabular-nums">
          <AnimatedNumber active={active} from={stats.new[0]} to={interpolate(stats.new)} />
          <ArrowUpRight aria-hidden="true" className="size-2.5 why-ink-success" />
        </div>
      </div>
      <div className="min-w-0 flex-1 px-3.5 py-4">
        <div className="flex items-center gap-1 text-[10px] text-foreground/50">
          <Clock3 aria-hidden="true" className="size-2.5 shrink-0" />
          Reply time
        </div>
        <div className="mt-0.5 flex items-center gap-1 font-semibold text-[12px] why-ink-strong tabular-nums">
          <AnimatedNumber
            active={active}
            format={(value) => `${Math.round(value)}m`}
            from={stats.reply[0]}
            to={interpolate(stats.reply)}
          />
          <ArrowUpRight aria-hidden="true" className="size-2.5 why-ink-success" />
        </div>
      </div>
      <div className="min-w-0 flex-1 px-3.5 py-4">
        <div className="flex items-center gap-1 text-[10px] text-foreground/50">
          <FileText aria-hidden="true" className="size-2.5 shrink-0" />
          Ready to quote
        </div>
        <div className="mt-0.5 flex items-center gap-1 font-semibold text-[12px] why-ink-strong tabular-nums">
          <AnimatedNumber active={active} from={stats.ready[0]} to={interpolate(stats.ready)} />
          <ArrowUpRight aria-hidden="true" className="size-2.5 why-ink-success" />
        </div>
      </div>
    </div>
  );
}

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

