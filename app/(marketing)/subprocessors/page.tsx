import type { Metadata } from "next";
import { deferToRuntimeConfig } from "@/lib/config/runtime-config-rendering";

import { StructuredData } from "@/components/seo/structured-data";
import { SubprocessorsPage } from "@/features/legal/components/subprocessors-page";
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
      `List of third-party subprocessors used by ${productName}, including their purpose, data location, and links to privacy policies.`,
    pathname: "/subprocessors",
    title: "Subprocessors",
  });
}

export default function SubprocessorsRoute() {
  const legalBehavior = enforceLegalRoute("subprocessors");
  if (legalBehavior.kind === "not-configured") {
    return <LegalNotConfigured title="Subprocessors" />;
  }
  if (legalBehavior.kind === "external") {
    return <LegalExternalLink title="Subprocessors" url={legalBehavior.url} />;
  }
  return <SubprocessorsContent />;
}

function SubprocessorsContent() {
  const breadcrumbItems = buildBreadcrumbsForPathname("/subprocessors", {
    "/subprocessors": "Subprocessors",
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
      <SubprocessorsPage />
    </>
  );
}
