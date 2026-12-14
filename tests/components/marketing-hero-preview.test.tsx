import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";

import {
  MarketingHeroPreview,
  marketingPreviewTabs,
} from "@/components/marketing/marketing-hero-preview";

/**
 * The hero preview is live DOM with five selectable Requo feature areas, not a
 * recording. These tests protect the tab contract and the absence of a video
 * element: both are what distinguishes the preview from the old walkthrough.
 */
describe("MarketingHeroPreview", () => {
  beforeAll(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  it("renders five Requo feature tabs without a video", () => {
    const { container } = render(<MarketingHeroPreview />);

    expect(screen.getAllByRole("tab")).toHaveLength(5);
    expect(marketingPreviewTabs).toEqual([
      "Home",
      "Inquiries",
      "Quotes",
      "Follow-ups",
      "Assistant",
    ]);
    expect(container.querySelector("video")).toBeNull();
  });

  it("switches the preview content when a tab is selected", () => {
    render(<MarketingHeroPreview />);
    const panel = screen.getByRole("tabpanel");

    expect(panel.textContent).toContain("Good morning, Morgan");
    expect(panel.textContent).toContain("Priority queue");

    fireEvent.click(screen.getByRole("tab", { name: "Quotes" }));

    expect(panel.textContent).toContain("Office wayfinding quote");
    expect(panel.textContent).not.toContain("Good morning, Morgan");
    expect(screen.getByRole("tab", { name: "Quotes" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("uses the real dashboard tour copy on the follow-ups and assistant screens", () => {
    render(<MarketingHeroPreview />);
    const panel = screen.getByRole("tabpanel");

    fireEvent.click(screen.getByRole("tab", { name: "Follow-ups" }));
    expect(panel.textContent).toContain("Follow up on viewed quote");
    expect(panel.textContent).toContain("Upcoming");

    fireEvent.click(screen.getByRole("tab", { name: "Assistant" }));
    expect(panel.textContent).toContain(
      "How can I help with your business?",
    );
    expect(panel.textContent).toContain(
      "Ask about inquiries, quotes, or customers",
    );
  });
});
