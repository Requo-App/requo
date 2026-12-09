import Link from "next/link";

/**
 * External-mode legal routes point to an operator-provided document. A meta
 * refresh plus an explicit link keeps this working in cached pages, where
 * calling `redirect()` from inside `"use cache"` is not reliable.
 */
export function LegalExternalLink({
  title,
  url,
}: {
  title: string;
  url: string;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-4 px-6 py-16">
      <meta httpEquiv="refresh" content={`0;url=${url}`} />
      <h1 className="font-heading text-3xl font-semibold tracking-tight">
        {title}
      </h1>
      <p className="text-muted-foreground">
        This installation uses an external document. If you were not
        redirected, continue below.
      </p>
      <Link className="underline" href={url}>
        Open {title}
      </Link>
    </main>
  );
}
