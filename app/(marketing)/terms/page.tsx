import type { Metadata } from "next";
import { cacheLife } from "next/cache";

import { StructuredData } from "@/components/seo/structured-data";
import { TermsOfServicePage } from "@/features/legal/components/terms-of-service-page";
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
    "The Requo Terms of Service cover public pages, businesses, user content, AI-assisted features, and liability limits for service businesses using Requo.",
  pathname: "/terms",
  title: "Terms of Service",
});

export default function TermsPage() {
  const legalBehavior = enforceLegalRoute("terms");
  if (legalBehavior.kind === "not-configured") {
    return <LegalNotConfigured title="Terms of Service" />;
  }
  if (legalBehavior.kind === "external") {
    return <LegalExternalLink title="Terms of Service" url={legalBehavior.url} />;
  }
  return <CachedTermsPage  />;
}

async function CachedTermsPage() {
  "use cache";
  cacheLife("hours");
  const breadcrumbItems = buildBreadcrumbsForPathname("/terms", {
    "/terms": "Terms of Service",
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
      <TermsOfServicePage />
    </>
  );
}
