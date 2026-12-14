"use client";

import { useState } from "react";

import { TruncatedTextWithTooltip } from "@/components/shared/truncated-text-with-tooltip";
import { formatNumber } from "@/features/analytics/format";
import { cn } from "@/lib/utils";

export type DonutSlice = {
  key: string;
  label: string;
  count: number;
  /** Share of the total (0–1). */
  share: number;
  /** Formatted value (money, count, …) shown in the legend. */
  value?: string;
  /** CSS colour for the segment and its legend dot. */
  color: string;
};

const SIZE = 120;
const STROKE = 10;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** Two degrees of padding between segments, matching the old chart. */
const GAP = CIRCUMFERENCE * (2 / 360);

/**
 * Outcome donut: a ring with small gaps between segments, the total in the
 * middle, and the breakdown in a legend beside it.
 *
 * A donut is a stacked bar wrapped into a circle, so this is drawn with
 * dashed circle strokes rather than a charting library. Segments carry a
 * semantic colour (accepted / awaiting / rejected / expired) and the legend
 * repeats the label, count, and share, so colour is never the only signal.
 */
export function Donut({
  slices,
  centerValue,
  centerLabel,
  ariaLabel,
  className,
}: {
  slices: DonutSlice[];
  centerValue: string;
  centerLabel: string;
  ariaLabel: string;
  className?: string;
}) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const total = slices.reduce((sum, slice) => sum + slice.count, 0);
  const drawable = slices.filter((slice) => slice.count > 0);
  const gap = drawable.length > 1 ? GAP : 0;

  const segments = slices.map((slice, index) => {
    const fraction = total > 0 ? slice.count / total : 0;
    const arc = fraction * CIRCUMFERENCE;
    // Prefix sum: every segment starts where the previous one ended.
    const offset =
      -slices
        .slice(0, index)
        .reduce(
          (sum, prior) =>
            sum + (total > 0 ? prior.count / total : 0) * CIRCUMFERENCE,
          0,
        );
    return { slice, fraction, length: Math.max(0, arc - gap), offset };
  });

  const active = slices.find((slice) => slice.key === activeKey);

  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-col items-center justify-center gap-5 @[22rem]:flex-row @[22rem]:items-center",
        className,
      )}
    >
      <div className="relative size-36 shrink-0 @[22rem]:size-40">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="size-full -rotate-90"
          role="group"
          aria-label={ariaLabel}
        >
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="var(--muted)"
            strokeWidth={STROKE}
            opacity={0.3}
          />
          {segments.map(({ slice, fraction, length, offset }) => {
            if (fraction <= 0) return null;
            const isActive = slice.key === activeKey;

            return (
              <circle
                key={slice.key}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={RADIUS}
                fill="none"
                stroke={slice.color}
                strokeWidth={isActive ? STROKE + 3 : STROKE}
                strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
                strokeDashoffset={offset}
                tabIndex={0}
                role="img"
                aria-label={`${slice.label}: ${formatNumber(slice.count)} (${Math.round(slice.share * 100)}%)`}
                className="cursor-pointer outline-none transition-[stroke-width] focus-visible:stroke-[13px]"
                onPointerEnter={() => setActiveKey(slice.key)}
                onPointerLeave={() => setActiveKey(null)}
                onFocus={() => setActiveKey(slice.key)}
                onBlur={() => setActiveKey(null)}
              >
                <title>{slice.label}</title>
              </circle>
            );
          })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl leading-none font-semibold tracking-tight text-foreground tabular-nums">
            {centerValue}
          </span>
          <span className="meta-label mt-1">{centerLabel}</span>
        </div>

        {active ? (
          <div className="tooltip-surface pointer-events-none absolute -top-2 left-1/2 z-10 -translate-x-1/2 -translate-y-full rounded-lg px-2.5 py-1.5 text-xs whitespace-nowrap">
            <span className="text-muted-foreground">{active.label}</span>
            <span className="ml-2 font-semibold text-foreground tabular-nums">
              {formatNumber(active.count)}
            </span>
            <span className="ml-1.5 text-muted-foreground tabular-nums">
              {Math.round(active.share * 100)}%
            </span>
          </div>
        ) : null}
      </div>

      <ul className="flex min-w-0 flex-1 flex-col gap-2.5">
        {slices.map((slice) => (
          <li
            key={slice.key}
            className="flex min-w-0 items-center gap-2 text-sm"
            onPointerEnter={() => setActiveKey(slice.key)}
            onPointerLeave={() => setActiveKey(null)}
          >
            <span
              aria-hidden
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: slice.color }}
            />
            <TruncatedTextWithTooltip
              text={slice.label}
              className="min-w-0 text-muted-foreground"
            />
            <span className="ml-auto shrink-0 font-semibold text-foreground tabular-nums">
              {formatNumber(slice.count)}
            </span>
            <span className="w-11 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
              {Math.round(slice.share * 100)}%
            </span>
            {slice.value ? (
              <span className="hidden w-20 shrink-0 text-right text-xs text-muted-foreground tabular-nums @[22rem]:block">
                {slice.value}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
