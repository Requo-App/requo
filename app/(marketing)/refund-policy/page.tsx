import type { Metadata } from "next";
import { cacheLife } from "next/cache";

import { StructuredData } from "@/components/seo/structured-data";
import { RefundPolicyPage } from "@/features/legal/components/refund-policy-page";
import { absoluteUrl, createPageMetadata } from "@/lib/seo/site";
import {
  buildBreadcrumbsForPathname,
  getBreadcrumbListStructuredData,
} from "@/lib/seo/structured-data";
import { enforceLegalRoute } from "@/lib/config/gating";
import { LegalExternalLink } from "@/features/legal/components/legal-external-link";
import { LegalNotConfigured } from "@/features/legal/components/legal-not-configured";

export const metadata: Metadata = createPageMetadata({
  description:
    "The Requo Refund Policy explains refund eligibility, subscription cancellation, and payment provider notes for service businesses using Requo.",
  pathname: "/refund-policy",
  title: "Refund Policy",
});

export default function RefundPage() {
  const legalBehavior = enforceLegalRoute("privacy");
  if (legalBehavior.kind === "not-configured") {
    return <LegalNotConfigured title="Refund Policy" />;
  }
  if (legalBehavior.kind === "external") {
    return <LegalExternalLink title="Refund Policy" url={legalBehavior.url} />;
  }
  return <CachedRefundPage  />;
}

async function CachedRefundPage() {
  "use cache";
  cacheLife("hours");

  const breadcrumbItems = buildBreadcrumbsForPathname("/refund-policy", {
    "/refund-policy": "Refund Policy",
  });
  const breadcrumbStructuredData = breadcrumbItems.length
    ? getBreadcrumbListStructuredData({
        items: breadcrumbItems.map((item) => ({
          ...item,
          url: absoluteUrl(item.url),
        })),
      })
    : null;

  return (
    <>
      {breadcrumbStructuredData ? (
        <StructuredData
          data={breadcrumbStructuredData}
          id="breadcrumb-structured-data"
        />
      ) : null}
      <RefundPolicyPage />
    </>
  );
}
