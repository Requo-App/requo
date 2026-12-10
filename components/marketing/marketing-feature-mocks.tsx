
import type { LandingFeatureId } from "@/components/marketing/marketing-data";

import { InquiriesPreviewMock } from "./marketing-feature-mocks-inquiries";
import { QuotePreviewMock } from "./marketing-feature-mocks-quotes";
import { FollowUpsPreviewMock } from "./marketing-feature-mocks-follow-ups";
import { AIDraftPreviewMock } from "./marketing-feature-mocks-ai-draft";
import { InvoicesPreviewMock } from "./marketing-feature-mocks-invoices";
import { AnalyticsPreviewMock } from "./marketing-feature-mocks-analytics";

export function MarketingFeatureMock({
  featureId,
  compact = false,
}: {
  featureId: LandingFeatureId;
  compact?: boolean;
}) {
  if (featureId === "inquiries")
    return <InquiriesPreviewMock compact={compact} />;
  if (featureId === "quotes") return <QuotePreviewMock compact={compact} />;
  if (featureId === "followUps")
    return <FollowUpsPreviewMock compact={compact} />;
  if (featureId === "ai") return <AIDraftPreviewMock compact={compact} />;
  if (featureId === "invoices") return <InvoicesPreviewMock compact={compact} />;
  return <AnalyticsPreviewMock compact={compact} />;
}

export { MarketingMockFrame } from "./marketing-mock-frame";
