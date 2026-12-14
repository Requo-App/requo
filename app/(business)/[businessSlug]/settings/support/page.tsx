import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, BookOpen, CircleHelp, Mail, MessageSquare } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ContactSupportForm } from "@/features/support/components/contact-support-form";
import {
  getHelpCenterUrl,
  getSupportEmail,
} from "@/lib/config/identity";
import { createNoIndexMetadata } from "@/lib/seo/site";
import { getBusinessOperationalPageContext } from "../_lib/page-context";

export const metadata: Metadata = createNoIndexMetadata({
  title: "Support",
  description: "Get help with onboarding, billing, troubleshooting, and product usage.",
});

export const instant = true;

/**
 * Support settings page — non-blocking structural shell.
 *
 * Returns the page content synchronously. The auth gate
 * (getBusinessOperationalPageContext) is resolved inside a
 * Suspense-wrapped child server component that redirects
 * unauthorized users without blocking the shell render.
 */
export default function BusinessSupportSettingsPage() {
  const helpCenterUrl = getHelpCenterUrl();
  const supportEmail = getSupportEmail();

  return (
    <>
      {/* Auth gate — redirects unauthorized users once resolved */}
      <Suspense fallback={null}>
        <SupportAuthGate />
      </Suspense>

      <PageHeader
        eyebrow="Business"
        title="Help & Support"
        description="Need help with setup, quoting workflows, billing, or troubleshooting? Send us a message or browse the help center."
      />

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <Alert>
          <MessageSquare />
          <AlertTitle>How to contact support</AlertTitle>
          <AlertDescription>
            Use the form below for quick questions and workflow guidance. For
            account-specific issues, billing clarifications, or sensitive
            details, email our support inbox directly. Support is by email —
            there is no live chat widget.
          </AlertDescription>
        </Alert>

        <Card>
          <CardHeader>
            <CardTitle>Contact support</CardTitle>
            <CardDescription>
              We reply to the email address you provide. Include what you were
              trying to do and any error text you saw; never send passwords or
              one-time codes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ContactSupportForm />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Helpful links</CardTitle>
            <CardDescription>
              Browse quick answers, setup guides, and contact channels.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Link
              href="/help"
              className="control-item flex items-center justify-between rounded-lg border border-border/70 px-3 py-2.5 transition-colors hover:border-primary/30"
            >
              <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                <CircleHelp className="size-4 text-muted-foreground" />
                Quick answers and help
              </span>
            </Link>

            {helpCenterUrl ? (
              <Link
                href={helpCenterUrl}
                target="_blank"
                rel="noreferrer"
                className="control-item flex items-center justify-between rounded-lg border border-border/70 px-3 py-2.5 transition-colors hover:border-primary/30"
              >
                <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <BookOpen className="size-4 text-muted-foreground" />
                  Full help center
                </span>
                <ArrowUpRight className="size-4 text-muted-foreground" />
              </Link>
            ) : null}

            <a
              href={`mailto:${supportEmail}`}
              className="control-item flex items-center justify-between rounded-lg border border-border/70 px-3 py-2.5 transition-colors hover:border-primary/30"
            >
              <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                <Mail className="size-4 text-muted-foreground" />
                Email support
              </span>
              <span className="text-xs text-muted-foreground">{supportEmail}</span>
            </a>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

/**
 * Auth gate component — resolves the business operational page context.
 * Redirects unauthorized users; renders nothing on success.
 */
async function SupportAuthGate() {
  await getBusinessOperationalPageContext();
  return null;
}
