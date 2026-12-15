import type { Metadata } from "next";
import { cacheLife } from "next/cache";

import { StructuredData } from "@/components/seo/structured-data";
import { DpaPage as DpaPageContent } from "@/features/legal/components/dpa-page";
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
    "Requo Data Processing Agreement (DPA) covering Standard Contractual Clauses, technical and organizational measures, and subprocessor disclosures for business customer data.",
  pathname: "/legal/dpa",
  title: "Data Processing Agreement",
});

export default function DpaPage() {
  const legalBehavior = enforceLegalRoute("dpa");
  if (legalBehavior.kind === "not-configured") {
    return <LegalNotConfigured title="Data Processing Addendum" />;
  }
  if (legalBehavior.kind === "external") {
    return <LegalExternalLink title="Data Processing Addendum" url={legalBehavior.url} />;
  }
  return <CachedDpaPage  />;
}

async function CachedDpaPage() {
  "use cache";
  cacheLife("hours");
  const breadcrumbItems = buildBreadcrumbsForPathname("/legal/dpa", {
    "/legal/dpa": "Data Processing Agreement",
  });
  const breadcrumbStructuredData = breadcrumbItems.length
    ? getBreadcrumbListStructuredData({
        items: [
          { name: "Home", url: absoluteUrl("/") },
          ...breadcrumbItems.map((item) => ({
            ...item,
            url: absoluteUrl(item.url),
          })),
        ],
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
      <DpaPageContent />
    </>
  );
}
