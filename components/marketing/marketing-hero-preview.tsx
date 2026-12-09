"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * The hero preview shows Requo's real product UI, not a generic analytics
 * mock: the home greeting and priority queue, the inquiries table, quotes,
 * follow-ups, and the Assistant. It keeps the measured hero shell (1312px tab
 * strip, 1183x580 window, 12px top radius) while the screens themselves follow
 * the dashboard's sidebar, top bar, stat cards, and status vocabulary.
 */

import { AppSidebar, TopBar } from "./marketing-hero-preview-chrome";
import { HomeScreen } from "./marketing-hero-preview-home";
import { InquiriesScreen } from "./marketing-hero-preview-inquiries";
import { QuotesScreen } from "./marketing-hero-preview-quotes";
import { FollowUpsScreen } from "./marketing-hero-preview-follow-ups";
import { AssistantScreen } from "./marketing-hero-preview-assistant";
import {
  STAGE_HEIGHT,
  STAGE_WIDTH,
  tabs,
  type TabKey,
} from "./marketing-hero-preview-shared";

function PreviewScreen({ active }: { active: TabKey }) {
  switch (active) {
    case "inquiries":
      return <InquiriesScreen />;
    case "quotes":
      return <QuotesScreen />;
    case "followUps":
      return <FollowUpsScreen />;
    case "assistant":
      return <AssistantScreen />;
    default:
      return <HomeScreen />;
  }
}

/* -------------------------------------------------------------------------- */
/* Scaled hero stage                                                          */
/* -------------------------------------------------------------------------- */

export function MarketingHeroPreview() {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [activeKey, setActiveKey] = useState<TabKey>("home");
  const active = tabs.find((tab) => tab.key === activeKey) ?? tabs[0];

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const update = () => setScale(Math.min(1, viewport.clientWidth / STAGE_WIDTH));
    update();

    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="marketing-hero-preview" ref={viewportRef}>
      <div
        className="marketing-hero-preview-stage relative"
        style={{ height: STAGE_HEIGHT * scale }}
      >
        <div
          className="absolute top-0 left-0"
          style={{
            width: STAGE_WIDTH,
            height: STAGE_HEIGHT,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          <div
            aria-label="Requo product areas"
            className="grid h-[49px] grid-cols-5 gap-px bg-border"
            role="tablist"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const selected = tab.key === active.key;
              return (
                <button
                  aria-controls="marketing-hero-preview-panel"
                  aria-selected={selected}
                  className={cn(
                    "flex min-w-0 cursor-pointer items-center justify-center gap-2 rounded-sm px-4 py-3.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "bg-card font-medium text-foreground"
                      : "bg-card/75 text-muted-foreground hover:bg-card",
                  )}
                  key={tab.key}
                  onClick={() => setActiveKey(tab.key)}
                  role="tab"
                  type="button"
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="marketing-preview-band flex justify-center pt-12">
            <div className="marketing-preview-shell relative flex h-[580px] w-[1183px] overflow-hidden rounded-t-xl border border-foreground/15 bg-muted">
              {/* High-resolution capture of the real Requo screen. The DOM
                  composition stays underneath for structure and a11y; the
                  capture is the pixel-accurate visual surface. */}
              {/* eslint-disable-next-line @next/next/no-img-element -- local landing-page captures */}
              <img
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-20 hidden size-full object-cover dark:block"
                onError={(event) => {
                  event.currentTarget.src = `/marketing/preview-${
                    active.key === "followUps" ? "followups" : active.key
                  }-light.webp`;
                }}
                src={`/marketing/preview-${active.key === "followUps" ? "followups" : active.key}-dark.webp`}
              />
              {/* eslint-disable-next-line @next/next/no-img-element -- local landing-page captures */}
              <img
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-20 size-full object-cover dark:hidden"
                src={`/marketing/preview-${active.key === "followUps" ? "followups" : active.key}-light.webp`}
              />
              <AppSidebar active={active.key} />
              <div className="my-1.5 mr-2 flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border/70 bg-card">
                <TopBar icon={active.icon} title={active.title} />
                <div
                  aria-labelledby={active.key}
                  className="min-h-0 flex-1 overflow-hidden"
                  id="marketing-hero-preview-panel"
                  role="tabpanel"
                >
                  <PreviewScreen active={active.key} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export { marketingPreviewTabs } from "./marketing-hero-preview-shared";
