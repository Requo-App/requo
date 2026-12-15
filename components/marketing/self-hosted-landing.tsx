import Link from "next/link";

import { BrandMark } from "@/components/shared/brand-mark";
import { getIdentity } from "@/lib/config/identity";

/** Minimal landing shown when Cloud marketing is disabled (self-hosted default). */
export function SelfHostedLanding() {
  const identity = getIdentity();

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center gap-8 px-6 py-16">
      <BrandMark />
      <div className="flex flex-col gap-3">
        <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
          {identity.productName}
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          {identity.tagline}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link
          className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-6 font-medium text-primary-foreground"
          href="/login"
        >
          Sign in
        </Link>
        <Link
          className="inline-flex h-11 items-center justify-center rounded-md border border-border px-6 font-medium"
          href="/signup"
        >
          Create account
        </Link>
      </div>
    </main>
  );
}
