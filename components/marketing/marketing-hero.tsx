import Link from "next/link";

import {
  CtaDemoButton,
  CtaPrimaryLink,
  CtaSection,
} from "@/components/marketing/cta-section";
import { BookDemoDialog } from "@/components/marketing/book-demo-dialog";
import {
  faqItems,
  landingFeatureItems,
} from "@/components/marketing/marketing-data";
import { MarketingHeroPreview } from "@/components/marketing/marketing-hero-preview";
import { InViewReveal } from "@/components/marketing/in-view-reveal";
import { MarketingEyebrow } from "@/components/marketing/marketing-eyebrow";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingHeroParallax } from "@/components/marketing/marketing-hero-parallax";
import { MarketingHeader } from "@/components/marketing/marketing-header";
import { BrandLogoIcon } from "@/components/shared/brand-mark";
import {
  MarketingFeatureRow,
} from "@/components/marketing/marketing-feature-row";
import { MarketingFeatureReveal } from "@/components/marketing/marketing-feature-reveal";
import { MarketingSectionHeader } from "@/components/marketing/marketing-section-header";
import { WorkflowSteps } from "@/components/marketing/workflow-steps";
import { WhyRequoShowcase } from "@/components/marketing/why-requo-graphics";
import { PublicPageShell } from "@/components/shared/public-page-shell";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";

// Indexes map into `faqItems` in `components/marketing/marketing-data.ts`.
// Keep these ranges in sync if the list changes.
const faqGroups = [
  { label: "The basics", indexes: [0, 9, 10, 11] },
  { label: "Your workflow", indexes: [3, 4, 5, 6, 12, 13, 14] },
  { label: "Customers & team", indexes: [1, 2, 7, 8] },
] as const;

export function MarketingHero() {
  return (
    <div
      className="marketing-landing overflow-x-clip"
      data-marketing-flat-cards
    >
      <PublicPageShell
        brandSubtitle={null}
        brandSize="lg"
        className="public-page--flush pb-28 pt-0 lg:pb-40"
        header={<MarketingHeader />}
      >
      <section className="relative pb-16 pt-10 sm:pb-24 sm:pt-12 lg:pb-32 lg:pt-20">
        <div className="marketing-pw-container marketing-hero-enter relative z-10 flex flex-col items-center px-4 sm:px-6 lg:px-8">
          <div className="relative mx-auto max-w-4xl text-center">
            <h1 className="text-balance font-medium text-[2rem]/[1.15] text-foreground sm:text-4xl/[1.15] md:text-5xl/[1.15]">
              <span className="block">
                Manage every
                <span aria-hidden="true" className="marketing-hero-icon">
                  <BrandLogoIcon className="size-5 text-primary sm:size-7" />
                </span>
                inquiry.
              </span>
              <span className="block">
                Send every{" "}
                <span className="text-primary underline decoration-primary/50 decoration-dashed">
                  quote.
                </span>
              </span>
            </h1>

            <h2 className="mx-auto mb-9 mt-5 max-w-3xl text-balance font-normal text-foreground/75 text-lg sm:mt-7 sm:text-xl">
              Send quotes in minutes and follow up on&nbsp;time&nbsp;— so
              nothing slips through.
            </h2>

            <div className="flex w-full flex-col items-center justify-center gap-4 sm:w-auto sm:flex-row">
              <BookDemoDialog
                className="marketing-pw-outline-button h-9 w-full gap-2 px-5 text-base sm:h-9 sm:w-auto"
                size="default"
                variant="outline"
              >
                Book a Demo
              </BookDemoDialog>
              <Button
                asChild
                className="h-9 w-full gap-2 px-5 text-base sm:h-9 sm:w-auto"
              >
                <Link href="/signup">Start Free Trial</Link>
              </Button>
            </div>
          </div>

          <MarketingHeroParallax className="marketing-hero-visual mt-6 w-full sm:mt-8 lg:mt-12">
            {/* The preview is a figure, not `role="img"`: its feature tabs are
                real controls, which an image role would hide from assistive
                technology. */}
            <figure className="marketing-hero-frame relative z-10">
              <figcaption className="sr-only">
                Requo product preview: the app with inquiries, quotes,
                follow-ups, AI drafts, and analytics
              </figcaption>
              <MarketingHeroPreview />
            </figure>
          </MarketingHeroParallax>
        </div>
      </section>

      <section className="relative z-10 w-full" id="why-requo">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] lg:grid-cols-[1fr_minmax(0,72rem)_1fr]">
          <div aria-hidden="true" className="p-[0.5px]">
            <div className="h-full rounded bg-background/75 max-lg:w-2" />
          </div>
          <div className="mx-auto w-full max-w-6xl p-[0.5px]">
            <WhyRequoShowcase />
          </div>
          <div aria-hidden="true" className="p-[0.5px]">
            <div className="h-full rounded bg-background/75 max-lg:w-2" />
          </div>
        </div>
      </section>

      <section
        className="relative z-10 mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8 lg:py-20 xl:px-0 xl:py-24"
        id="workflow"
      >
        <MarketingSectionHeader
          eyebrow="How it works"
          intro="Capture the request, send a quote, follow up on time, and know when it turns into work."
          title={
            <>
              Keep every{" "}
              <span className="text-muted-foreground">
                opportunity moving.
              </span>
            </>
          }
        />

        <InViewReveal className="relative z-10 mt-8 sm:mt-10 lg:mt-14">
          <WorkflowSteps />
        </InViewReveal>
      </section>

      <section
        className="relative z-10 mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8 lg:py-20 xl:px-0 xl:py-24"
        id="features"
      >
        <MarketingSectionHeader
          eyebrow="The Requo business"
          intro="Capture requests, send professional quotes, and see what needs attention without switching tools."
          title={
            <>
              One connected workflow from inquiry to{" "}
              <span className="text-muted-foreground">accepted quote.</span>
            </>
          }
        />

        <div className="relative z-10 mt-14 flex flex-col gap-12 lg:mt-16 lg:gap-16">
          {landingFeatureItems.map((item, index) => (
            <MarketingFeatureReveal className="w-full" key={item.id}>
              <MarketingFeatureRow
                description={item.description}
                featureId={item.id}
                reverse={index % 2 === 1}
                title={item.title}
              />
            </MarketingFeatureReveal>
          ))}
        </div>
      </section>

      <section className="relative z-10 mx-auto mt-24 grid w-full max-w-6xl scroll-mt-32 gap-10 px-4 sm:mt-32 sm:px-6 lg:mt-40 lg:grid-cols-[1fr_1.4fr] lg:gap-14 lg:px-8 xl:px-0" id="faq">
        <InViewReveal className="relative z-10 flex flex-col items-start gap-3 sm:gap-4 lg:sticky lg:top-32 lg:self-start">
          <h2 className="font-heading text-2xl font-semibold tracking-tight text-balance sm:text-3xl lg:text-4xl xl:text-5xl">
            Questions you&rsquo;re probably asking.
          </h2>
          <p className="max-w-2xl text-sm leading-snug text-muted-foreground sm:text-base sm:leading-6 lg:text-lg lg:leading-7">
            Direct answers about how Requo works, what your customers see, and how it fits your workflow.
          </p>
        </InViewReveal>

        <div className="relative z-10 mt-8 flex flex-col gap-8 sm:mt-10 sm:gap-10">
          {faqGroups.map((group, groupIndex) => (
            <InViewReveal
              className="flex flex-col gap-2.5 sm:gap-3"
              delay={80 + groupIndex * 60}
              key={group.label}
            >
              <div className="flex items-center gap-2.5 sm:gap-3">
                <span className="font-mono text-[10px] font-semibold text-muted-foreground sm:text-[11px]">
                  0{groupIndex + 1}
                </span>
                <MarketingEyebrow>{group.label}</MarketingEyebrow>
              </div>

              <Accordion
                className="marketing-faq w-full border-t border-border/40"
                collapsible
                defaultValue={groupIndex === 0 ? "faq-0-0" : undefined}
                type="single"
              >
                {group.indexes.map((itemIndex, qIndex) => {
                  const item = faqItems[itemIndex];

                  if (!item) return null;

                  return (
                    <AccordionItem
                      className="marketing-faq-item border-b border-border/40"
                      key={item.question}
                      value={`faq-${groupIndex}-${qIndex}`}
                    >
                      <AccordionTrigger className="marketing-faq-trigger py-3.5 text-left text-sm font-medium tracking-tight text-muted-foreground sm:py-4 sm:text-base lg:text-lg">
                        {item.question}
                      </AccordionTrigger>
                      <AccordionContent className="marketing-faq-content pb-4 text-xs leading-snug text-muted-foreground sm:pb-5 sm:text-sm sm:leading-5 lg:text-base lg:leading-6">
                        {item.answer}
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            </InViewReveal>
          ))}
        </div>
      </section>

      <InViewReveal className="mt-24 sm:mt-32 lg:mt-40" delay={120}>
        <CtaSection
          headline="Stop losing track of customer requests."
          headingId="home-final-cta"
          sub="Manage inquiries, send quotes, and follow up from one place."
        >
          <CtaPrimaryLink href="/signup" />
          <CtaDemoButton />
        </CtaSection>
      </InViewReveal>

      </PublicPageShell>
      <MarketingFooter />
    </div>
  );
}
