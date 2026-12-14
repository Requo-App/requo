import type { ReactNode } from "react";

import { MadeWithRequo } from "@/components/shared/made-with-requo";
import { BusinessInquiryBrand } from "@/features/inquiries/components/public-inquiry-brand";
import { InquiryBusinessContact } from "@/features/inquiries/components/public-inquiry-contact";
import { PublicInquiryReceivedFeedback } from "@/features/inquiries/components/public-inquiry-received-feedback";
import {
  NoSupportingCardsInquiryTemplate,
  ShowcaseInquiryTemplate,
  SplitInquiryTemplate,
} from "@/features/inquiries/components/public-inquiry-templates";
import type {
  PublicInquiryFormState,
  PublicInquiryBusiness,
} from "@/features/inquiries/types";
import { hasFeatureAccess } from "@/lib/plans/entitlements";

type PublicInquiryPageRendererProps = {
  business: PublicInquiryBusiness;
  action: (
    state: PublicInquiryFormState,
    formData: FormData,
  ) => Promise<PublicInquiryFormState>;
  headerAction?: ReactNode;
  beforeHero?: ReactNode;
  previewMode?: boolean;
  submitted?: boolean;
};

export function PublicInquiryPageRenderer({
  business,
  action,
  headerAction,
  beforeHero,
  previewMode = false,
  submitted = false,
}: PublicInquiryPageRendererProps) {
  const config = business.inquiryPageConfig;

  if (submitted) {
    return <PublicInquiryReceivedFeedback business={business} />;
  }

  return (
    <div className="public-page">
      <div className="public-page-stack">
        {beforeHero}

        <header className="public-page-header max-sm:rounded-none max-sm:border-0 max-sm:px-1 max-sm:py-2 max-sm:shadow-none max-sm:before:opacity-0">
          <BusinessInquiryBrand business={business} />
          {headerAction ? (
            <div className="flex w-full flex-col gap-3 [&>*]:w-full sm:w-auto sm:flex-row sm:flex-wrap sm:justify-end sm:[&>*]:w-auto">
              {headerAction}
            </div>
          ) : null}
        </header>

        {config.template === "no_supporting_cards" ? (
          <NoSupportingCardsInquiryTemplate
            business={business}
            action={action}
            previewMode={previewMode}
          />
        ) : null}
        {config.template === "showcase" ? (
          <ShowcaseInquiryTemplate
            business={business}
            action={action}
            previewMode={previewMode}
          />
        ) : null}
        {config.template === "split" ? (
          <SplitInquiryTemplate
            business={business}
            action={action}
            previewMode={previewMode}
          />
        ) : null}
      </div>
      <InquiryBusinessContact business={business} centered />

      {!hasFeatureAccess(business.plan, "removeWatermark") ? (
        <MadeWithRequo />
      ) : null}
    </div>
  );
}
