import type { Metadata } from "next";
import { cacheLife } from "next/cache";

import { StructuredData } from "@/components/seo/structured-data";
import { SubprocessorsPage } from "@/features/legal/components/subprocessors-page";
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
    "List of third-party subprocessors used by Requo, including their purpose, data location, and links to privacy policies.",
  pathname: "/subprocessors",
  title: "Subprocessors",
});

export default function SubprocessorsRoute() {
  const legalBehavior = enforceLegalRoute("subprocessors");
  if (legalBehavior.kind === "not-configured") {
    return <LegalNotConfigured title="Subprocessors" />;
  }
  if (legalBehavior.kind === "external") {
    return <LegalExternalLink title="Subprocessors" url={legalBehavior.url} />;
  }
  return <CachedSubprocessorsRoute  />;
}

async function CachedSubprocessorsRoute() {
  "use cache";
  cacheLife("hours");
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
