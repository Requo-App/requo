"use client";

/** Team card mock: drifting cursors handing a task between lanes. */

import { useRef, type CSSProperties, type ReactNode } from "react";
import {
  Check,
  CircleCheck,
  Clock3,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import {
  motion,
} from "motion/react";

import { cn } from "@/lib/utils";

import { useIsActive } from "./why-requo-graphics-shared";
type CursorBadgeProps = {
  avatar: ReactNode;
  className: string;
  color: string;
  drift?: boolean;
  active: boolean;
  name: string;
};

function CursorBadge({ active, avatar, className, color, drift = true, name }: CursorBadgeProps) {
  const driftAnimation = drift && active
    ? { x: [0, 6, -3, 0], y: [0, -4, 3, 0] }
    : undefined;
  const driftTransition = drift && active
    ? { duration: 6, ease: "easeInOut" as const, repeat: Infinity }
    : undefined;

  return (
    <motion.div
      animate={driftAnimation}
      className={cn("pointer-events-none absolute z-30 flex items-start", className)}
      initial={false}
      transition={driftTransition}
    >
      <svg aria-hidden="true" className="size-6 shrink-0 drop-shadow-sm" fill="none" viewBox="0 0 16 16">
        <path
          d="M2 1.5 14 6.4 8.6 8.1 6.6 13.6 2 1.5Z"
          fill={color}
          stroke="white"
          strokeLinejoin="round"
          strokeWidth="1.25"
        />
      </svg>
      <span
        className="mt-5 -ml-1.5 flex items-center gap-1 whitespace-nowrap rounded-full py-0.5 pr-2 pl-0.5 font-medium text-[10px] why-ink-inverse shadow-md"
        style={{ backgroundColor: color }}
      >
        <span className="flex size-4 shrink-0 items-center justify-center overflow-hidden rounded-full why-surface-panel why-ink-dark">
          {avatar}
        </span>
        {name}
      </span>
    </motion.div>
  );
}

function dotGrid() {
  return {
    backgroundImage: "radial-gradient(circle at 1px 1px, var(--color-zinc-500) 1px, transparent 0)",
    backgroundSize: "12px 12px",
  } satisfies CSSProperties;
}

function LaneLabel({
  count,
  icon: Icon,
  iconClassName,
  label,
}: {
  count: number;
  icon: LucideIcon;
  iconClassName: string;
  label: string;
}) {
  return (
    <div className="flex items-center gap-1.5 px-2 pt-1 pb-2">
      <Icon aria-hidden="true" className={cn("size-4 shrink-0", iconClassName)} />
      <span className="font-medium why-ink-strong text-xs">{label}</span>
      <span className="rounded-full border border-border/60 why-surface-panel px-1.5 font-mono text-[10px] why-ink-strong tabular-nums leading-4">
        {count}
      </span>
    </div>
  );
}

function AddTask({ className }: { className?: string }) {
  return (
    <div className={cn("flex gap-2 rounded-xl why-surface-glass p-2", className)}>
      <Check aria-hidden="true" className="size-4 opacity-50 why-ink-muted" />
      <span className="font-medium text-xs why-ink-strong">Add new task</span>
    </div>
  );
}

const laneClassName =
  "flex flex-col rounded-xl why-surface-soft p-1 pb-4 ring-1 ring-border/60";

export function TeamGraphic({ hovered = false }: { hovered?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const active = useIsActive(rootRef);

  return (
    <div aria-hidden="true" className="relative -mb-8 h-[24rem] overflow-hidden" ref={rootRef}>
      <CursorBadge
        active={active}
        avatar={<Sparkles aria-hidden="true" className="size-2.5" />}
        className="top-[72%] left-[34%]"
        color="var(--color-rose-500)"
        name="Requo AI"
      />
      <CursorBadge
        active={active}
        avatar={<span className="text-[9px] font-semibold">Y</span>}
        className="top-[60%] right-[12%]"
        color="var(--color-gray-950)"
        name="You"
      />

      <div className="why-graphic-fade-bottom h-full p-px">
        <div className="grid h-full grid-cols-2 gap-2">
          <div className={laneClassName}>
            <LaneLabel
              count={hovered ? 1 : 2}
              icon={Clock3}
              iconClassName="why-ink-warning"
              label="In Progress"
            />
            <div className="flex flex-1 flex-col gap-3">
              <div className="relative h-28 rounded-xl why-surface-glass ring-1 ring-border/60">
                <div aria-hidden="true" className="absolute inset-2 z-0 opacity-25" style={dotGrid()} />
                <div
                  className={cn(
                    "why-task-entrance absolute inset-0 z-10",
                    hovered && "why-task-card--handed-off",
                  )}
                >
                  <div
                    className={cn(
                      "relative flex h-28 flex-col justify-between rounded-xl why-surface-panel p-3.5 ring-1 ring-border/60",
                      hovered
                        ? "translate-x-[calc(100%+18px)] translate-y-0 rotate-0 shadow-md"
                        : "translate-3 rotate-4 shadow-2xl ",
                      "transition-[translate,rotate,box-shadow] duration-500 ease-out",
                    )}
                  >
                    <CursorBadge
                      active={active}
                      avatar={<span className="text-[9px] font-semibold">D</span>}
                      className="right-8 -bottom-3"
                      color="var(--color-blue-500)"
                      drift={false}
                      name="Diana"
                    />
                    <div className="font-semibold text-sm why-ink-strong">Send quote to Sarah Jenkins</div>
                    <div className="flex items-center gap-1.5">
                      <span className="relative size-4 overflow-hidden rounded-full before:absolute before:inset-0 before:rounded-full before:border before:border-foreground/20">
                        <span className="flex size-full items-center justify-center bg-accent text-[8px] font-semibold why-ink-strong">
                          D
                        </span>
                      </span>
                      <span className="font-medium text-xs why-ink-strong">Diana</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex h-28 flex-col justify-between rounded-xl why-surface-panel p-3.5 ring-1 ring-border/60">
                <div className="font-semibold text-sm why-ink-strong">Reply to kitchen remodel inquiry</div>
                <div className="flex items-center gap-1.5">
                  <span className="flex size-4 items-center justify-center rounded-full why-surface-panel ring-1 ring-foreground/10">
                    <Sparkles aria-hidden="true" className="size-2.5" />
                  </span>
                  <span className="font-medium text-xs why-ink-strong">Requo AI</span>
                </div>
              </div>
              <AddTask className="mt-auto" />
            </div>
          </div>
          <div className={laneClassName}>
            <LaneLabel
              count={hovered ? 8 : 7}
              icon={CircleCheck}
              iconClassName="why-ink-success"
              label="Done"
            />
            <div className="flex flex-1 flex-col">
              <div className="relative flex min-h-28 flex-1 items-center justify-center rounded-xl why-surface-glass ring-1 ring-border/60">
                <div
                  className={cn(
                    "font-semibold why-ink-muted text-sm transition-opacity duration-300",
                    hovered && "opacity-0",
                  )}
                >
                  Complete
                </div>
                <div aria-hidden="true" className="absolute inset-2 z-0 opacity-25" style={dotGrid()} />
              </div>
            </div>
            <AddTask className="mt-3" />
          </div>
        </div>
      </div>
    </div>
  );
}
