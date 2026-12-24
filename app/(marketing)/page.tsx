import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { deferToRuntimeConfig } from "@/lib/config/runtime-config-rendering";

import {
  faqItems,
  landingFeatureItems,
} from "@/components/marketing/marketing-data";
import { MarketingHero } from "@/components/marketing/marketing-hero";
import { SelfHostedLanding } from "@/components/marketing/self-hosted-landing";
import { StructuredData } from "@/components/seo/structured-data";
import { isMarketingEnabled } from "@/lib/config/features";
import { getIdentity } from "@/lib/config/identity";
import { isBillingEnabled } from "@/lib/deployment";
import {
  getFaqPageStructuredData,
  getSoftwareApplicationStructuredData,
} from "@/lib/seo/structured-data";
import {
  absoluteUrl,
  createPageMetadata,
  getSiteOrigin,
} from "@/lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  await deferToRuntimeConfig();
  const identity = getIdentity();

  return {
    ...createPageMetadata({
      absoluteTitle: `${identity.productName} | Quote & Inquiry Management for Service Businesses`,
      description: identity.description,
      pathname: "/",
    }),
    keywords: [
      "quote software",
      "quotation software",
      "estimate software",
      "proposal software",
      "service business software",
      "inquiry management",
      "quote tracking",
      "follow-up software",
      "custom quote software",
      "inquiry to quote",
    ],
  };
}

export default function MarketingPage() {
  if (!isMarketingEnabled()) {
    return <SelfHostedLanding />;
  }
  const identity = getIdentity();
  return (
    <CachedMarketingHome
      billingEnabled={isBillingEnabled()}
      description={identity.description}
      pricingUrl={absoluteUrl("/pricing")}
      siteName={identity.productName}
      url={getSiteOrigin()}
    />
  );
}

async function CachedMarketingHome({
  billingEnabled,
  description,
  pricingUrl,
  siteName,
  url,
}: {
  billingEnabled: boolean;
  description: string;
  pricingUrl: string;
  siteName: string;
  url: string;
}) {
  "use cache";
  cacheLife("hours");
  const softwareApplicationStructuredData = getSoftwareApplicationStructuredData(
    {
      description,
      featureList: landingFeatureItems.map((item) => item.title),
      name: siteName,
      offers: !billingEnabled
        ? []
        : [
            { price: 0, priceCurrency: "USD", url: pricingUrl },
            { price: 9, priceCurrency: "USD", url: pricingUrl },
            { price: 24, priceCurrency: "USD", url: pricingUrl },
          ],
      url,
    },
  );
  const faqPageStructuredData = getFaqPageStructuredData({
    items: faqItems,
  });

  return (
    <>
      <StructuredData
        data={softwareApplicationStructuredData}
        id="requo-software-application-structured-data"
      />
      <StructuredData
        data={faqPageStructuredData}
        id="requo-faq-page-structured-data"
      />
      <MarketingHero />
    </>
  );
}
