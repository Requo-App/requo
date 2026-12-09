"use client";

import { useState, type CSSProperties } from "react";
import {
  ArrowUpRight,
} from "lucide-react";

import { WhyRequoReveal } from "@/components/marketing/why-requo-reveal";
import { cn } from "@/lib/utils";

import { CaptureGraphic } from "./why-requo-graphics-capture";
import { QuoteGraphic } from "./why-requo-graphics-quote";
import { TeamGraphic } from "./why-requo-graphics-team";

/**
 * The three "Why Requo" cards mirror the reference showcase: three flat
 * surfaces, a live product mock in each, and a looping demo that starts when
 * the section scrolls into view. All copy is Requo's own inquiry → quote →
 * follow-up workflow; the motion values are the reference timings.
 */

const cards = [
  {
    title: "Capture every request",
    subtitle: "before it gets forgotten",
    description: "Every inquiry lands in one place with a clear next step, even when it arrives by phone, form, or DM.",
    graphic: CaptureGraphic,
    revealDelay: 200,
  },
  {
    title: "Quote from what you know",
    subtitle: "not from a blank page",
    description: "AI drafts from your pricing library and past quotes. You review every line before a customer sees it.",
    graphic: QuoteGraphic,
    revealDelay: 300,
  },
  {
    title: "Follow up and hand off",
    subtitle: "across your team and AI",
    description: "Reminders, accepted quotes, and invoices stay connected so the next step is never a guess.",
    graphic: TeamGraphic,
    revealDelay: 450,
  },
] as const;

export function WhyRequoShowcase() {
  const [hoveredCard, setHoveredCard] = useState<number | null>(null);

  return (
    <div className="why-showcase">
      <div className="why-showcase-heading">
        <p className="why-showcase-eyebrow">
          Why Requo
          <span aria-hidden="true" className="why-showcase-eyebrow-fade" />
        </p>
        <h3 className="why-showcase-title">
          <span className="block text-foreground">Turn every inquiry into action</span>
          <span className="block text-muted-foreground">your team and AI can ship today</span>
        </h3>
      </div>

      <WhyRequoReveal className="relative z-10 mt-9 lg:mt-[3.25rem]">
        <ul className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((card, index) => {
          const Graphic = card.graphic;
          return (
            <li
              className={cn(
                "mx-auto w-full max-w-[35rem] sm:max-w-none",
                index === 2 && "sm:col-span-2 xl:col-span-1",
              )}
              data-why-card
              key={card.title}
              style={
                {
                  "--why-index": index,
                  "--why-reveal-delay": `${card.revealDelay}ms`,
                } as CSSProperties
              }
            >
              <div
                className="why-showcase-card group grid h-full grid-rows-[auto_1fr] overflow-hidden rounded-lg"
                onMouseEnter={() => setHoveredCard(index)}
                onMouseLeave={() =>
                  setHoveredCard((current) => (current === index ? null : current))
                }
              >
                <div className="relative px-4 pt-5 pb-2 sm:px-5 sm:pt-8 xl:px-8 xl:pb-4">
                  <ArrowUpRight
                    aria-hidden="true"
                    className="absolute top-4 right-4 z-30 size-4 text-primary transition-all duration-150 -translate-x-[2px] translate-y-[2px] opacity-0 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100 xl:top-6 xl:right-6"
                  />
                  <h4 className="line-clamp-2 min-h-[2lh] max-w-md pr-6 font-medium leading-snug text-lg text-balance xl:text-xl">
                    <span className="text-foreground">{card.title}</span>{" "}
                    <span className="block text-muted-foreground">{card.subtitle}</span>
                  </h4>
                  <p className="sr-only">{card.description}</p>
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none relative flex flex-col justify-end overflow-hidden px-3 pt-5 pb-5 sm:pt-6 sm:pb-6 xl:px-4"
                >
                  {index === 2 ? (
                    <TeamGraphic hovered={hoveredCard === index} />
                  ) : (
                    <Graphic />
                  )}
                </div>
              </div>
            </li>
          );
          })}
        </ul>
      </WhyRequoReveal>
    </div>
  );
}

export { CaptureGraphic } from "./why-requo-graphics-capture";
export { QuoteGraphic } from "./why-requo-graphics-quote";
export { TeamGraphic } from "./why-requo-graphics-team";
