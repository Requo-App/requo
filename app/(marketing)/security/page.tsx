import type { Metadata } from "next";
import { deferToRuntimeConfig } from "@/lib/config/runtime-config-rendering";

import { StructuredData } from "@/components/seo/structured-data";
import { SecurityPage } from "@/features/legal/components/security-page";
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
      `Learn how ${productName} protects your data with TLS 1.3 encryption, AES-256 at rest, role-based access control, security headers, and GDPR-aligned practices.`,
    pathname: "/security",
    title: "Security",
  });
}

export default function SecurityRoutePage() {
  const legalBehavior = enforceLegalRoute("security");
  if (legalBehavior.kind === "not-configured") {
    return <LegalNotConfigured title="Security" />;
  }
  if (legalBehavior.kind === "external") {
    return <LegalExternalLink title="Security" url={legalBehavior.url} />;
  }
  return <SecurityContent />;
}

function SecurityContent() {
  const breadcrumbItems = buildBreadcrumbsForPathname("/security", {
    "/security": "Security",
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
      <SecurityPage />
    </>
  );
}
