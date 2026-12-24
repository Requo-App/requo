import type { Metadata } from "next";
import { deferToRuntimeConfig } from "@/lib/config/runtime-config-rendering";

import { StructuredData } from "@/components/seo/structured-data";
import { DpaPage as DpaPageContent } from "@/features/legal/components/dpa-page";
import { absoluteUrl, createPageMetadata } from "@/lib/seo/site";
import {
  buildBreadcrumbsForPathname,
  getBreadcrumbListStructuredData,
} from "@/lib/seo/structured-data";
import { enforceLegalRoute } from "@/lib/config/gating";
import { getIdentity } from "@/lib/config/identity";
import { LegalExternalLink } from "@/features/legal/components/legal-external-link";
import { LegalNotConfigured } from "@/features/legal/components/legal-not-configured";

export async function generateMetadata(): Promise<Metadata> {
  await deferToRuntimeConfig();
  const productName = getIdentity().productName;
  return createPageMetadata({
    description:
      `${productName} Data Processing Agreement (DPA) covering Standard Contractual Clauses, technical and organizational measures, and subprocessor disclosures for business customer data.`,
    pathname: "/legal/dpa",
    title: "Data Processing Agreement",
  });
}

export default function DpaPage() {
  const legalBehavior = enforceLegalRoute("dpa");
  if (legalBehavior.kind === "not-configured") {
    return <LegalNotConfigured title="Data Processing Addendum" />;
  }
  if (legalBehavior.kind === "external") {
    return <LegalExternalLink title="Data Processing Addendum" url={legalBehavior.url} />;
  }
  return <DpaContent />;
}

function DpaContent() {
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
