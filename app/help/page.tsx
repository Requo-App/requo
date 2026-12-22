import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, LifeBuoy, Mail } from "lucide-react";

import { faqItems } from "@/components/marketing/marketing-data";
import { StructuredData } from "@/components/seo/structured-data";
import { PublicPageShell } from "@/components/shared/public-page-shell";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { ContactSupportForm } from "@/features/support/components/contact-support-form";
import {
  getHelpCenterUrl,
  getProductName,
  getSupportEmail,
} from "@/lib/config/identity";
import { getFaqPageStructuredData } from "@/lib/seo/structured-data";
import { createPageMetadata } from "@/lib/seo/site";

export function generateMetadata(): Metadata {
  return createPageMetadata({
    description: `Find quick answers about inquiries, quotes, billing, and accounts, or contact ${getProductName()} support directly.`,
    pathname: "/help",
    title: "Help & Support",
  });
}

export default function HelpPage() {
  const helpCenterUrl = getHelpCenterUrl();
  const supportEmail = getSupportEmail();
  const productName = getProductName();

  return (
    <>
      <StructuredData
        data={getFaqPageStructuredData({ items: faqItems })}
        id="help-faq-structured-data"
      />
      <PublicPageShell
        headerAction={
          <Button asChild size="sm" variant="outline">
            <Link href="/login">Sign in</Link>
          </Button>
        }
      >
        <section className="px-4 pb-20 pt-12 sm:px-6 sm:pt-16 lg:px-8">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
            <header className="flex flex-col gap-3">
              <span className="eyebrow">Help &amp; support</span>
              <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                How can we help?
              </h1>
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                Quick answers are below. Browse the full help center for guides,
                or send us a message and we will reply by email.
              </p>
            </header>

            <div className="grid items-start gap-6 lg:grid-cols-2">
              <section className="section-panel flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                    <LifeBuoy className="size-5 text-muted-foreground" />
                    Quick answers
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Common questions about {productName} and the inquiry-to-invoice
                    workflow.
                  </p>
                </div>

                <Accordion type="single" collapsible className="w-full">
                  {faqItems.map((item, index) => (
                    <AccordionItem
                      key={item.question}
                      value={`help-faq-${index}`}
                      className="border-b border-border/60 last:border-b-0"
                    >
                      <AccordionTrigger className="py-3 text-left text-sm font-medium">
                        {item.question}
                      </AccordionTrigger>
                      <AccordionContent className="pb-4 text-sm leading-6 text-muted-foreground">
                        {item.answer}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>

                {helpCenterUrl ? (
                  <Link
                    href={helpCenterUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="control-item inline-flex w-fit items-center gap-1.5 text-sm font-medium text-foreground underline underline-offset-4"
                  >
                    Browse the full help center
                    <ArrowUpRight className="size-4" />
                  </Link>
                ) : null}
              </section>

              <section className="section-panel flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                    <Mail className="size-5 text-muted-foreground" />
                    Contact support
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Use the form for account, billing, and workflow questions.
                    We reply to the email address you provide.
                  </p>
                </div>

                <ContactSupportForm />

                <p className="text-xs text-muted-foreground">
                  Prefer email? Write to{" "}
                  <a
                    className="font-medium text-foreground underline underline-offset-4"
                    href={`mailto:${supportEmail}`}
                  >
                    {supportEmail}
                  </a>
                  .
                </p>
              </section>
            </div>
          </div>
        </section>
      </PublicPageShell>
    </>
  );
}
