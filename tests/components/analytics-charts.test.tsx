import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FollowUpComparisonChart } from "@/features/analytics/components/charts/follow-up-comparison-chart";
import { RevenueChart } from "@/features/analytics/components/charts/revenue-chart";
import { TeamActivityChart } from "@/features/analytics/components/charts/team-activity-chart";
import { TrendChart } from "@/features/analytics/components/charts/trend-chart";
import { Donut } from "@/features/analytics/components/primitives/donut";
import type { TeamData } from "@/features/analytics/types";

const trendPoints = [
  { label: "Mar 1", inquiries: 4, quotesSent: 2, priorInquiries: 1 },
  { label: "Mar 2", inquiries: 6, quotesSent: 3, priorInquiries: 5 },
];

const trendSeries = [
  {
    key: "inquiries",
    label: "Inquiries",
    color: "var(--chart-series-1)",
    priorKey: "priorInquiries",
    format: "number" as const,
  },
  {
    key: "quotesSent",
    label: "Quotes sent",
    color: "var(--chart-series-2)",
    format: "number" as const,
  },
];

describe("analytics SVG charts", () => {
  it("renders a trend plot and exposes values on keyboard focus", () => {
    render(
      <TrendChart
        points={trendPoints}
        series={trendSeries}
        showCompare
        ariaLabel="Pipeline activity"
      />,
    );

    const chart = screen.getByRole("img", { name: "Pipeline activity" });
    fireEvent.focus(chart);
    fireEvent.keyDown(chart, { key: "ArrowRight" });

    // The previous-period ghost is labelled as such, not left to the dash.
    expect(screen.getByText("Inquiries (previous)")).toBeInTheDocument();
  });

  it("removes a series from the plot when its legend toggle is pressed", () => {
    const { container } = render(
      <TrendChart
        points={trendPoints}
        series={trendSeries}
        ariaLabel="Pipeline activity"
      />,
    );

    expect(container.querySelectorAll('[data-series="inquiries"]')).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Inquiries" }));

    expect(container.querySelector('[data-series="inquiries"]')).toBeNull();
    expect(screen.getByRole("button", { name: "Inquiries" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("draws bars and the average line for revenue and hides empty periods", () => {
    const { container, rerender } = render(
      <RevenueChart
        points={[
          { label: "Mar 1", revenueInCents: 50_000, quotesAccepted: 2 },
          { label: "Mar 2", revenueInCents: 25_000, quotesAccepted: 1 },
        ]}
        currency="CAD"
        ariaLabel="Revenue won"
      />,
    );

    expect(container.querySelectorAll('rect[data-series="revenue"]')).toHaveLength(2);
    expect(container.querySelector('[data-series="avgDeal"] path')).not.toBeNull();

    rerender(
      <RevenueChart
        points={[{ label: "Mar 1", revenueInCents: 0, quotesAccepted: 0 }]}
        currency="CAD"
        ariaLabel="Revenue won"
      />,
    );
    expect(screen.getByText("No won revenue in this period.")).toBeInTheDocument();
  });

  it("draws grouped follow-up bars on a 0–1 domain", () => {
    render(
      <FollowUpComparisonChart
        effectiveness={{
          withFollowUp: {
            sent: 10,
            responded: 5,
            responseRate: 0.5,
            accepted: 2,
            acceptanceRate: 0.2,
          },
          withoutFollowUp: {
            sent: 10,
            responded: 2,
            responseRate: 0.2,
            accepted: 1,
            acceptanceRate: 0.1,
          },
        }}
        ariaLabel="Follow-up effectiveness"
      />,
    );

    expect(screen.getByRole("img", { name: "Follow-up effectiveness" })).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  it("stacks team activity and drops hidden members from the stack", () => {
    const activity: TeamData["activitySeries"] = {
      bucketLabels: ["Jan", "Feb"],
      members: [
        { userId: "u1", name: "Avery", counts: [2, 1] },
        { userId: "u2", name: "Blake", counts: [1, 3] },
      ],
    };

    const { container } = render(
      <TeamActivityChart activity={activity} ariaLabel="Team activity" />,
    );

    expect(container.querySelectorAll('rect[data-series="u1"]')).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Blake" }));

    expect(container.querySelector('[data-series="u2"]')).toBeNull();
    expect(screen.getByRole("button", { name: "Blake" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("renders donut segments and keeps the legend readable without colour", () => {
    render(
      <Donut
        slices={[
          { key: "won", label: "Won", count: 6, share: 0.6, color: "var(--success)" },
          { key: "open", label: "Open", count: 4, share: 0.4, color: "var(--warning)" },
        ]}
        centerValue="10"
        centerLabel="Quotes"
        ariaLabel="Quote outcomes"
      />,
    );

    expect(screen.getByRole("group", { name: "Quote outcomes" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Won: 6 (60%)" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Open: 4 (40%)" })).toBeInTheDocument();
    const [won, open] = screen.getAllByRole("listitem");
    expect(within(won).getByText("Won")).toBeInTheDocument();
    expect(within(won).getByText("6")).toBeInTheDocument();
    expect(within(won).getByText("60%")).toBeInTheDocument();
    expect(within(open).getByText("Open")).toBeInTheDocument();
    expect(within(open).getByText("40%")).toBeInTheDocument();
  });
});
