import Link from "next/link";

import { getIdentity } from "@/lib/config/identity";

/**
 * Shown instead of Requo's legal claims when a self-hosted operator uses
 * `legalMode: external` but has not configured a document URL.
 */
export function LegalNotConfigured({ title }: { title: string }) {
  const identity = getIdentity();
  const support = identity.supportEmail;

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-4 px-6 py-16">
      <h1 className="font-heading text-3xl font-semibold tracking-tight">
        {title}
      </h1>
      <p className="text-muted-foreground">
        This document has not been configured for this installation. The
        operator must provide a {title.toLowerCase()} before using this site.
      </p>
      <p className="text-sm text-muted-foreground">
        Need help?{" "}
        <Link className="underline" href={`mailto:${support}`}>
          {support}
        </Link>
      </p>
    </main>
  );
}
