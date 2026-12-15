import { BusinessInquirySpotlight } from "@/features/inquiries/components/public-inquiry-brand";
import {
  InquiryFormCard,
  InquiryIntro,
  InquiryShowcaseImage,
  InquirySupportCards,
} from "@/features/inquiries/components/public-inquiry-sections";
import type {
  PublicInquiryFormState,
  PublicInquiryBusiness,
} from "@/features/inquiries/types";
import { cn } from "@/lib/utils";

type PublicInquiryTemplateProps = {
  business: PublicInquiryBusiness;
  action: (
    state: PublicInquiryFormState,
    formData: FormData,
  ) => Promise<PublicInquiryFormState>;
  previewMode?: boolean;
};

export function SplitInquiryTemplate({
  business,
  action,
  previewMode,
}: PublicInquiryTemplateProps) {
  const config = business.inquiryPageConfig;
  const isMobileCompact = config.mobileLayout === "compact";

  return (
    <section className="w-full py-4 sm:py-6 lg:py-8">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,0.85fr)_minmax(28rem,1fr)] xl:items-start xl:gap-12">
        <div
          className={cn(
            "order-2 flex min-w-0 flex-col gap-6 xl:order-1 xl:gap-7",
            isMobileCompact && "hidden xl:flex",
          )}
        >
          <InquiryIntro business={business} variant="compact" />
          {config.showSupportingCards ? (
            <InquirySupportCards cards={config.cards} />
          ) : null}
          <InquiryShowcaseImage business={business} />
        </div>

        <InquiryFormCard
          action={action}
          title={config.formTitle}
          description={config.formDescription}
          previewMode={previewMode}
          business={business}
          className="order-1 xl:order-2 xl:sticky xl:top-6"
        />
      </div>
    </section>
  );
}

export function NoSupportingCardsInquiryTemplate({
  business,
  action,
  previewMode,
}: PublicInquiryTemplateProps) {
  const config = business.inquiryPageConfig;
  const isMobileCompact = config.mobileLayout === "compact";

  return (
    <section className="w-full py-4 sm:py-6 lg:py-8">
      <div className="flex flex-col gap-8 lg:gap-10">
        <InquiryFormCard
          action={action}
          title={config.formTitle}
          description={config.formDescription}
          previewMode={previewMode}
          business={business}
          className="order-1 mx-auto w-full max-w-5xl lg:order-3"
        />

        <div
          className={cn(
            "order-2 flex flex-col gap-6 lg:order-1 lg:gap-10",
            isMobileCompact && "hidden lg:flex",
          )}
        >
          <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 text-center">
            <InquiryIntro business={business} align="center" />
          </div>

          <InquiryShowcaseImage business={business} />
        </div>
      </div>
    </section>
  );
}

export function ShowcaseInquiryTemplate({
  business,
  action,
  previewMode,
}: PublicInquiryTemplateProps) {
  const config = business.inquiryPageConfig;
  const isMobileCompact = config.mobileLayout === "compact";

  return (
    <section className="w-full py-4 sm:py-6 lg:py-8">
      <div className="grid gap-10 lg:grid-cols-[minmax(28rem,1fr)_minmax(0,0.95fr)]">
        <InquiryFormCard
          action={action}
          title={config.formTitle}
          description={config.formDescription}
          previewMode={previewMode}
          business={business}
          className="lg:sticky lg:top-6"
        />

        <div className="flex min-w-0 flex-col gap-6 lg:gap-7">
          {!isMobileCompact ? (
            <div className="lg:hidden">
              <InquiryIntro business={business} variant="compact" />
            </div>
          ) : null}

          <div className="hero-panel hidden lg:block">
            <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:p-7">
              <BusinessInquirySpotlight business={business} />
              <InquiryIntro business={business} />
            </div>
          </div>

          {config.showSupportingCards ? (
            <div className={cn(isMobileCompact && "hidden lg:block")}>
              <InquirySupportCards cards={config.cards} />
            </div>
          ) : null}
          <div className={cn(isMobileCompact && "hidden lg:block")}>
            <InquiryShowcaseImage business={business} />
          </div>
        </div>
      </div>
    </section>
  );
}
