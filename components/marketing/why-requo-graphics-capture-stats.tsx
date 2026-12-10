"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Clock3, FileText, Inbox } from "lucide-react";
import { AnimatePresence, animate, motion } from "motion/react";

import type { AgentJob, AgentStep } from "./why-requo-graphics-capture-data";

/** Capture graphic animated pieces: counting numbers, step rows, stats strip. */

export function AnimatedNumber({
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

export function StepRow({ step, active }: { step: AgentStep; active: boolean }) {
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

export function AgentStats({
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
