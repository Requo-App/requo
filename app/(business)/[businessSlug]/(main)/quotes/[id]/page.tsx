import { Suspense } from "react";

import {
  DashboardDetailPageSkeleton,
} from "@/components/shell/dashboard-detail-page-skeleton";

import { createNoIndexMetadata } from "@/lib/seo/site";
import type { Metadata } from "next";

export const metadata: Metadata = createNoIndexMetadata({
  title: "Quote detail",
  description: "View, edit, send, or track a single quote for this business.",
});

export const instant = true;
import {
  QuoteDetailRegion,
  type QuoteDetailPageProps,
} from "@/features/quotes/components/quote-detail-region-frame";

/**
 * Quote detail page — returns the structural shell synchronously.
 *
 * All dynamic reads (params, getAppShellContext, quote queries) are pushed into
 * a `<Suspense>`-wrapped child server component so the shell paints instantly
 * on client navigation. A thrown frame or feed reaches the segment error
 * boundary, which renders the dashboard retry card instead of leaving the
 * loading skeleton in place.
 *
 * Staging: the frame resolves the core row plus the two cheap lookups the
 * header's actions need (contact email, linked invoice). Pricing library and
 * business settings (editor-only), line items, activity, follow-ups, and
 * customer history each stream behind their own region, so the published view
 * never waits on draft-only data and a slow feed never holds back the header.
 */
export default function QuoteDetailPage({
  params,
}: QuoteDetailPageProps) {
  return (
    <Suspense fallback={<DashboardDetailPageSkeleton variant="quote" />}>
      <QuoteDetailRegion params={params} />
    </Suspense>
  );
}

/* -------------------------------------------------------------------------- */
/*  Frame — params + context + core row + header actions                      */
/* -------------------------------------------------------------------------- */
