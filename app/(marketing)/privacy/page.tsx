import type { Metadata } from "next";
import { cacheLife } from "next/cache";

import { StructuredData } from "@/components/seo/structured-data";
import { PrivacyPolicyPage } from "@/features/legal/components/privacy-policy-page";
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
    "The Requo Privacy Policy covers accounts, public inquiry pages, quote links, uploads, and AI-assisted drafts for service businesses using Requo.",
  pathname: "/privacy",
  title: "Privacy Policy",
});

export default function PrivacyPage() {
  const legalBehavior = enforceLegalRoute("privacy");
  if (legalBehavior.kind === "not-configured") {
    return <LegalNotConfigured title="Privacy Policy" />;
  }
  if (legalBehavior.kind === "external") {
    return <LegalExternalLink title="Privacy Policy" url={legalBehavior.url} />;
  }
  return <CachedPrivacyPage  />;
}

async function CachedPrivacyPage() {
  "use cache";
  cacheLife("hours");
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
