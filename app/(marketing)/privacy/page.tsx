import type { Metadata } from "next";
import { deferToRuntimeConfig } from "@/lib/config/runtime-config-rendering";

import { StructuredData } from "@/components/seo/structured-data";
import { PrivacyPolicyPage } from "@/features/legal/components/privacy-policy-page";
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
      `The ${productName} Privacy Policy covers accounts, public inquiry pages, quote links, uploads, and AI-assisted drafts for service businesses using ${productName}.`,
    pathname: "/privacy",
    title: "Privacy Policy",
  });
}

export default function PrivacyPage() {
  const legalBehavior = enforceLegalRoute("privacy");
  if (legalBehavior.kind === "not-configured") {
    return <LegalNotConfigured title="Privacy Policy" />;
  }
  if (legalBehavior.kind === "external") {
    return <LegalExternalLink title="Privacy Policy" url={legalBehavior.url} />;
  }
  return <PrivacyContent />;
}

function PrivacyContent() {
  const breadcrumbItems = buildBreadcrumbsForPathname("/privacy", {
    "/privacy": "Privacy Policy",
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
      <PrivacyPolicyPage />
    </>
  );
}
