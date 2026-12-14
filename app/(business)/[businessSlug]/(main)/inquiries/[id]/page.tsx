import { Suspense } from "react";

import { DashboardDetailPageSkeleton } from "@/components/shell/dashboard-detail-page-skeleton";
import { createNoIndexMetadata } from "@/lib/seo/site";
import type { Metadata } from "next";

export const metadata: Metadata = createNoIndexMetadata({
  title: "Inquiry detail",
  description: "View and respond to a single inquiry for this business.",
});

export const instant = true;
import {
  InquiryDetailRegion,
  type InquiryDetailPageProps,
} from "@/features/inquiries/components/inquiry-detail-region-frame";

/**
 * Inquiry detail page — returns the structural shell synchronously.
 *
 * All dynamic reads (params, getAppShellContext, queries) are pushed into
 * `<Suspense>`-wrapped child server components so the shell paints instantly
 * on client navigation. Independently-failing regions (follow-ups,
 * customer history) are wrapped in co-located error boundaries.
 *
 * Staging: the frame resolves only the core row plus the related quotes the
 * header's primary action depends on, then paints the header, overview, and
 * sidebars. Attachments, notes, activity, follow-ups, and customer history
 * each stream behind their own region so a slow feed never holds back the
 * record.
 */
export default function InquiryDetailPage({
  params,
}: InquiryDetailPageProps) {
  // Keep a Suspense boundary so structural chrome paints before dynamic reads.
  return (
    <Suspense fallback={<DashboardDetailPageSkeleton variant="inquiry" />}>
      <InquiryDetailRegion params={params} />
    </Suspense>
  );
}
