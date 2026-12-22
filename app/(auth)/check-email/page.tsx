import type { Metadata } from "next";
import { Suspense } from "react";
import { MailCheck } from "lucide-react";
import Link from "next/link";

import { AuthShell } from "@/components/shell/auth-shell";
import { getProductName } from "@/lib/config/identity";
import { createNoIndexMetadata } from "@/lib/seo/site";
import { AuthFormSkeleton } from "@/features/auth/components/auth-form-skeleton";
import { ResendVerificationButton } from "@/features/auth/components/resend-verification-button";
import { getAuthPathWithNext, getSafeAuthRedirectPath } from "@/lib/auth/redirects";
import { onboardingPath } from "@/features/onboarding/routes";
import { isEmailVerificationRequired } from "@/lib/env";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = createNoIndexMetadata({
  description: `Check your email inbox to verify your ${getProductName()} account.`,
  title: "Check your email",
});

export const instant = true;

export default function CheckEmailPage({
  searchParams,
}: {
  searchParams: Promise<{
    email?: string | string[];
    reason?: string | string[];
    next?: string | string[];
  }>;
}) {
  return (
    <Suspense
      fallback={
        <AuthShell badge="Verify email" title="Check your inbox" layout="centered">
          <AuthFormSkeleton />
        </AuthShell>
      }
    >
      <CheckEmailContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CheckEmailContent({
  searchParams,
}: {
  searchParams: Promise<{
    email?: string | string[];
    reason?: string | string[];
    next?: string | string[];
  }>;
}) {
  const { email, reason, next } = await searchParams;
  const emailAddress = typeof email === "string" ? email : email?.[0];
  const emailReason =
    typeof reason === "string" ? reason : reason?.[0];
  const isMagicLink = emailReason === "magic-link";
  const nextValue = typeof next === "string" ? next : next?.[0];
  const loginHref = getAuthPathWithNext("/login", nextValue);
  // When this install does not require verification, the emailed link is
  // optional — say so and make sign-in the primary action instead of
  // implying the account is locked until the link is clicked.
  const verificationRequired = !isMagicLink && isEmailVerificationRequired;
  const resendCallbackURL = `/login?verified=success&next=${encodeURIComponent(
    getSafeAuthRedirectPath(nextValue, onboardingPath),
  )}`;

  return (
    <AuthShell
      badge={
        isMagicLink
          ? "Sign in link"
          : verificationRequired
            ? "Verify email"
            : "Account created"
      }
      title="Check your inbox"
      layout="centered"
    >
      <div className="flex flex-col items-center justify-center gap-5 pt-2 text-center">
        <div className="rounded-full bg-primary/10 p-4">
          <MailCheck className="size-7 text-primary-ink" />
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm leading-6 text-muted-foreground">
            We sent{" "}
            {isMagicLink ? "a one-time sign-in link" : "a verification link"}{" "}
            to{" "}
            {emailAddress ? (
              <span className="font-medium text-foreground">{emailAddress}</span>
            ) : (
              "your email address"
            )}
            .{" "}
            {isMagicLink
              ? "Open the link on this device to sign in—it expires shortly."
              : verificationRequired
                ? "Click the link to verify your account and sign in."
                : "You can also sign in right away — verifying your email is optional."}
          </p>
        </div>
        <div className="mt-4 w-full">
          <Button
            asChild
            className="w-full"
            variant={verificationRequired || isMagicLink ? "outline" : "default"}
            size="lg"
          >
            <Link href={loginHref}>
              {verificationRequired || isMagicLink
                ? "Return to login"
                : "Continue to sign in"}
            </Link>
          </Button>
          {verificationRequired && emailAddress ? (
            <ResendVerificationButton
              email={emailAddress}
              callbackURL={resendCallbackURL}
            />
          ) : null}
        </div>
      </div>
    </AuthShell>
  );
}
