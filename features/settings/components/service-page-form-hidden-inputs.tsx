"use client";

/** Hidden form inputs carrying the controlled service-page state. */

import {
  type InquiryPageCard,
  type InquiryPageMobileLayout,
  type InquiryPageShowcaseImageCrop,
  type InquiryPageShowcaseImageFrame,
  type InquiryPageShowcaseImageSize,
  type InquiryPageTemplate,
} from "@/features/inquiries/page-config";

export function ServicePageHiddenInputs({
  businessType,
  publicInquiryEnabled,
  effectiveTemplate,
  mobileLayout,
  effectiveShowSupportingCards,
  effectiveShowShowcaseImage,
  showBusinessContact,
  showcaseImageUrl,
  showcaseImageFrame,
  showcaseImageSize,
  showcaseImageCrop,
  cards,
}: {
  businessType: string;
  publicInquiryEnabled: boolean;
  effectiveTemplate: InquiryPageTemplate;
  mobileLayout: InquiryPageMobileLayout;
  effectiveShowSupportingCards: boolean;
  effectiveShowShowcaseImage: boolean;
  showBusinessContact: boolean;
  showcaseImageUrl: string;
  showcaseImageFrame: InquiryPageShowcaseImageFrame;
  showcaseImageSize: InquiryPageShowcaseImageSize;
  showcaseImageCrop: InquiryPageShowcaseImageCrop;
  cards: InquiryPageCard[];
}) {
  return (
    <>
        {/* The service inherits the business's template; it is not editable
            here. Template changes happen in Settings → Template. */}
        <input
          name="businessType"
          type="hidden"
          value={businessType}
        />
        <input
          name="publicInquiryEnabled"
          type="hidden"
          value={String(publicInquiryEnabled)}
        />
        <input name="template" type="hidden" value={effectiveTemplate} />
        <input name="mobileLayout" type="hidden" value={mobileLayout} />
        <input
          name="showSupportingCards"
          type="hidden"
          value={String(effectiveShowSupportingCards)}
        />
        <input
          name="showShowcaseImage"
          type="hidden"
          value={String(effectiveShowShowcaseImage)}
        />
        <input
          name="showBusinessContact"
          type="hidden"
          value={String(showBusinessContact)}
        />
        <input name="showcaseImageUrl" type="hidden" value={showcaseImageUrl} />
        <input
          name="showcaseImageFrame"
          type="hidden"
          value={showcaseImageFrame}
        />
        <input
          name="showcaseImageSize"
          type="hidden"
          value={showcaseImageSize}
        />
        <input
          name="showcaseImageCropX"
          type="hidden"
          value={String(showcaseImageCrop.x)}
        />
        <input
          name="showcaseImageCropY"
          type="hidden"
          value={String(showcaseImageCrop.y)}
        />
        <input
          name="showcaseImageCropZoom"
          type="hidden"
          value={String(showcaseImageCrop.zoom)}
        />
        <input name="cards" type="hidden" value={JSON.stringify(cards)} />
    </>
  );
}
