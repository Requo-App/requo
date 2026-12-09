"use client";

import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";

import { cn } from "@/lib/utils";

import { AnalyticsTooltip, type AnalyticsTooltipSeries } from "./analytics-tooltip";

/**
 * Categorical SVG plot used by the analytics tabs.
 *
 * The analytics charts are fixed, read-only views over small series, so they
 * do not need a charting library. This module draws the geometry, axes, and
 * pointer/keyboard tooltip directly. Keeping the chart DOM in React also means
 * the plot is part of the server-rendered HTML instead of a client-only
 * ResizeObserver tree.
 *
 * Coordinates live in a 640-unit viewBox. The SVG scales horizontally to the
 * card; labels and the tooltip are HTML overlays positioned by percentage, so
 * text never stretches with the plot. Strokes use non-scaling strokes for the
 * same reason.
 */

const VIEW_WIDTH = 640;
const PLOT_TOP = 10;
const PLOT_BOTTOM = 28;
const PLOT_LEFT = 56;
const PLOT_RIGHT = 12;

export type SvgChartDatum = {
  label: string;
  [key: string]: string | number | null | undefined;
};

export type SvgChartSeries = {
  key: string;
  label?: string;
  color: string;
  kind?: "line" | "area" | "bar";
  /** Previous-period ghost line. */
  dashed?: boolean;
  /** Bars sharing a stack id stack; otherwise they group side by side. */
  stackId?: string;
};

export type SvgChartProps = {
  data: SvgChartDatum[];
  series: SvgChartSeries[];
  ariaLabel: string;
  height?: number;
  /** Override the Y domain (for a 0–1 rate chart). */
  domainMax?: number;
  /** Round axis labels to integers. */
  integerTicks?: boolean;
  yTickFormat?: (value: number) => string;
  /** Tooltip rows; may include prior-period keys not present in `series`. */
  tooltipSeries?: AnalyticsTooltipSeries[];
  className?: string;
};

const DEFAULT_HEIGHT = 260;

function numeric(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function niceStep(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  const exponent = Math.floor(Math.log10(raw));
  const fraction = raw / 10 ** exponent;
  const nice =
    fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 3 ? 3 : fraction <= 5 ? 5 : 10;
  return nice * 10 ** exponent;
}

function buildTicks(rawMax: number, integer: boolean) {
  const max = rawMax > 0 ? rawMax : 1;
  const step = integer
    ? Math.max(1, niceStep(max / 4))
    : niceStep(max / 4);
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  // A tiny epsilon keeps 0.1 + 0.2 style drift out of the loop condition.
  for (let value = 0; value <= end + step / 1000; value += step) {
    ticks.push(Number(value.toFixed(10)));
  }
  if (ticks.length < 2) ticks.push(end);
  return { ticks, max: ticks[ticks.length - 1] ?? 1 };
}

function tickIndices(length: number, maxLabels = 6): number[] {
  if (length <= maxLabels) return Array.from({ length }, (_, index) => index);
  return Array.from({ length: maxLabels }, (_, index) =>
    Math.round((index * (length - 1)) / (maxLabels - 1)),
  );
}

function linePath(points: Array<{ x: number; y: number | null }>): string {
  let path = "";
  let started = false;
  for (const point of points) {
    if (point.y === null) continue;
    path += `${started ? "L" : "M"}${point.x} ${point.y}`;
    started = true;
  }
  return path;
}

function areaPath(
  points: Array<{ x: number; y: number | null }>,
  baseline: number,
): string {
  const drawn = points.filter(
    (point): point is { x: number; y: number } => point.y !== null,
  );
  if (drawn.length < 2) return "";
  const first = drawn[0];
  const last = drawn[drawn.length - 1];
  return `${linePath(drawn)}L${last.x} ${baseline}L${first.x} ${baseline}Z`;
}

export function SvgChart({
  data,
  series,
  ariaLabel,
  height = DEFAULT_HEIGHT,
  domainMax,
  integerTicks = false,
  yTickFormat = (value) => String(value),
  tooltipSeries = [],
  className,
}: SvgChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const plotHeight = height - PLOT_TOP - PLOT_BOTTOM;
  const plotWidth = VIEW_WIDTH - PLOT_LEFT - PLOT_RIGHT;
  const count = data.length;
  const barSeries = series.filter((entry) => entry.kind === "bar");
  const lineSeries = series.filter((entry) => entry.kind !== "bar");
  const stacked = barSeries.some((entry) => entry.stackId);

  const { ticks, max } = useMemo(() => {
    let rawMax = 0;
    for (const datum of data) {
      if (stacked) {
        const total = barSeries.reduce(
          (sum, entry) => sum + (numeric(datum[entry.key]) ?? 0),
          0,
        );
        rawMax = Math.max(rawMax, total);
      }
      for (const entry of series) {
        rawMax = Math.max(rawMax, numeric(datum[entry.key]) ?? 0);
      }
    }
    return buildTicks(domainMax ?? rawMax, integerTicks);
  }, [barSeries, data, domainMax, integerTicks, series, stacked]);

  const xFor = (index: number) =>
    PLOT_LEFT + (count === 0 ? plotWidth / 2 : ((index + 0.5) / count) * plotWidth);
  const yFor = (value: number) =>
    PLOT_TOP + plotHeight - (value / max) * plotHeight;
  const baseline = PLOT_TOP + plotHeight;

  const groupedBarWidth = stacked
    ? Math.min(28, (plotWidth / Math.max(count, 1)) * 0.55)
    : Math.min(
        28,
        (plotWidth / Math.max(count, 1)) * 0.72 / Math.max(barSeries.length, 1),
      );
  const groupedWidth = groupedBarWidth * barSeries.length;
  const xLabels = tickIndices(count);
  const activeDatum = activeIndex === null ? null : data[activeIndex];

  const tooltipPayload = useMemo(() => {
    if (!activeDatum) return [];
    const payload: Array<{
      dataKey: string;
      value: number;
      payload: SvgChartDatum;
    }> = [];
    for (const entry of tooltipSeries) {
      const value = numeric(activeDatum[entry.key]);
      if (value !== null) {
        payload.push({ dataKey: entry.key, value, payload: activeDatum });
      }
      if (entry.priorKey) {
        const prior = numeric(activeDatum[entry.priorKey]);
        if (prior !== null) {
          payload.push({
            dataKey: entry.priorKey,
            value: prior,
            payload: activeDatum,
          });
        }
      }
    }
    return payload;
  }, [activeDatum, tooltipSeries]);

  function setIndexFromPointer(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || count === 0) return;
    const x = ((event.clientX - rect.left) / rect.width) * VIEW_WIDTH;
    const ratio = (x - PLOT_LEFT) / plotWidth;
    // Buckets are centred in equal-width bands, so the band under the
    // pointer is the bucket being inspected.
    const index = Math.floor(ratio * count);
    setActiveIndex(Math.max(0, Math.min(count - 1, index)));
  }

  function onKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    if (count === 0) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      setActiveIndex((current) => {
        const next = (current ?? -1) + (event.key === "ArrowRight" ? 1 : -1);
        return Math.max(0, Math.min(count - 1, next));
      });
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(count - 1);
    }
  }

  if (count === 0) {
    return null;
  }

  const activeX = activeIndex === null ? null : xFor(activeIndex);
  const tooltipLeft =
    activeX === null ? 50 : Math.max(12, Math.min(88, (activeX / VIEW_WIDTH) * 100));

  return (
    <div
      className={cn("relative w-full flex-1 outline-none", className)}
      style={{ height, minHeight: height }}
    >
      <svg
        viewBox={`0 0 ${VIEW_WIDTH} ${height}`}
        preserveAspectRatio="none"
        className="h-full w-full touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-ring"
        role="img"
        aria-label={ariaLabel}
        tabIndex={0}
        onPointerMove={setIndexFromPointer}
        onPointerLeave={() => setActiveIndex(null)}
        onFocus={() => setActiveIndex((current) => current ?? 0)}
        onBlur={() => setActiveIndex(null)}
        onKeyDown={onKeyDown}
      >
        <title>{ariaLabel}</title>

        {ticks.map((tick) => {
          const y = yFor(tick);
          return (
            <line
              key={`grid-${tick}`}
              x1={PLOT_LEFT}
              x2={VIEW_WIDTH - PLOT_RIGHT}
              y1={y}
              y2={y}
              stroke="var(--chart-grid)"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}

        {activeX !== null ? (
          <line
            x1={activeX}
            x2={activeX}
            y1={PLOT_TOP}
            y2={baseline}
            stroke="var(--border)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        ) : null}

        {stacked
          ? data.map((datum, datumIndex) => {
              let stackValue = 0;
              const values = barSeries.map(
                (entry) => numeric(datum[entry.key]) ?? 0,
              );
              const lastPositive = values.reduce(
                (last, value, index) => (value > 0 ? index : last),
                -1,
              );
              return barSeries.map((entry, seriesIndex) => {
                const value = values[seriesIndex];
                if (value <= 0) {
                  return null;
                }
                const lower = stackValue;
                stackValue += value;
                const top = yFor(stackValue);
                const bottom = yFor(lower);
                return (
                  <rect
                    key={`${entry.key}-${datumIndex}`}
                    data-series={entry.key}
                    x={xFor(datumIndex) - groupedBarWidth / 2}
                    y={top}
                    width={groupedBarWidth}
                    height={Math.max(0, bottom - top)}
                    fill={entry.color}
                    rx={seriesIndex === lastPositive ? 3 : 0}
                  />
                );
              });
            })
          : data.map((datum, datumIndex) =>
              barSeries.map((entry, seriesIndex) => {
                const value = numeric(datum[entry.key]) ?? 0;
                if (value <= 0) return null;
                const x =
                  xFor(datumIndex) -
                  groupedWidth / 2 +
                  seriesIndex * groupedBarWidth;
                const y = yFor(value);
                return (
                  <rect
                    key={`${entry.key}-${datumIndex}`}
                    data-series={entry.key}
                    x={x}
                    y={y}
                    width={Math.max(1, groupedBarWidth - 1.5)}
                    height={Math.max(0, baseline - y)}
                    fill={entry.color}
                    rx={3}
                  />
                );
              }),
            )}

        {lineSeries.map((entry) => {
          const points = data.map((datum, datumIndex) => ({
            x: xFor(datumIndex),
            y:
              numeric(datum[entry.key]) === null
                ? null
                : yFor(numeric(datum[entry.key]) as number),
          }));
          const path = linePath(points);
          const fillPath =
            entry.kind === "area" ? areaPath(points, baseline) : "";
          return (
            <g key={entry.key} data-series={entry.key}>
              {fillPath ? (
                <path
                  d={fillPath}
                  fill={entry.color}
                  opacity={0.12}
                  stroke="none"
                />
              ) : null}
              <path
                d={path}
                fill="none"
                stroke={entry.color}
                strokeWidth={entry.dashed ? 1 : 2}
                strokeDasharray={entry.dashed ? "4 4" : undefined}
                strokeOpacity={entry.dashed ? 0.4 : 1}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </g>
          );
        })}
      </svg>

      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {activeIndex !== null
          ? lineSeries.map((entry) => {
              const value = numeric(data[activeIndex]?.[entry.key]);
              if (value === null) return null;
              return (
                <span
                  key={`dot-${entry.key}`}
                  className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
                  style={{
                    left: `${(xFor(activeIndex) / VIEW_WIDTH) * 100}%`,
                    top: `${(yFor(value) / height) * 100}%`,
                    backgroundColor: entry.color,
                    borderColor: "var(--card)",
                  }}
                />
              );
            })
          : null}

        <div className="absolute top-0 left-0 h-full w-14">
          {ticks.map((tick) => (
            <span
              key={`y-${tick}`}
              className="absolute right-1.5 -translate-y-1/2 meta-label tabular-nums"
              style={{ top: `${(yFor(tick) / height) * 100}%` }}
            >
              {yTickFormat(tick)}
            </span>
          ))}
        </div>

        {xLabels.map((index) => (
          <span
            key={`x-${index}`}
            className="absolute -translate-x-1/2 whitespace-nowrap meta-label"
            style={{
              left: `${(xFor(index) / VIEW_WIDTH) * 100}%`,
              top: `${((baseline + 6) / height) * 100}%`,
            }}
          >
            {data[index]?.label}
          </span>
        ))}
      </div>

      {activeDatum && tooltipPayload.length > 0 ? (
        <div
          className="pointer-events-none absolute top-0 z-10 max-w-64 -translate-x-1/2"
          style={{ left: `${tooltipLeft}%` }}
        >
          <AnalyticsTooltip
            active
            payload={tooltipPayload}
            label={activeDatum.label}
            series={tooltipSeries}
          />
        </div>
      ) : null}
    </div>
  );
}
