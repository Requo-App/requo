import type { Metadata } from "next";
import { deferToRuntimeConfig } from "@/lib/config/runtime-config-rendering";

import { StructuredData } from "@/components/seo/structured-data";
import { RefundPolicyPage } from "@/features/legal/components/refund-policy-page";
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
      `The ${productName} Refund Policy explains refund eligibility, subscription cancellation, and payment provider notes for service businesses using ${productName}.`,
    pathname: "/refund-policy",
    title: "Refund Policy",
  });
}

export default function RefundPage() {
  const legalBehavior = enforceLegalRoute("privacy");
  if (legalBehavior.kind === "not-configured") {
    return <LegalNotConfigured title="Refund Policy" />;
  }
  if (legalBehavior.kind === "external") {
    return <LegalExternalLink title="Refund Policy" url={legalBehavior.url} />;
  }
  return <RefundContent />;
}

function RefundContent() {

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
