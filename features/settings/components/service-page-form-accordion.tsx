"use client";

/** Service-page accordion: basics, content, layout, cards, showcase, and contact sections. */

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  type InquiryPageCard,
  type InquiryPageMobileLayout,
  type InquiryPageShowcaseImageCrop,
  type InquiryPageShowcaseImageFrame,
  type InquiryPageShowcaseImageSize,
  type InquiryPageTemplate,
} from "@/features/inquiries/page-config";
import type { DragEndEvent } from "@dnd-kit/core";

import {
  BasicsSection,
  ContentSection,
  LayoutSection,
  CardsSection,
  ShowcaseSection,
  ContactSection,
} from "./service-page-sections";

import type { Dispatch, SetStateAction } from "react";

import type { PlanTier } from "@/lib/plans/plans";
export function ServicePageAccordion({
  serviceName,
  serviceSlug,
  isPending,
  nameError,
  slugError,
  settingsSlug,
  onServiceNameChange,
  onServiceSlugChange,
  headline,
  formTitle,
  thankYouMessage,
  eyebrow,
  brandTagline,
  description,
  formDescription,
  pageCustomizationLocked,
  plan,
  businessName,
  shortDescription,
  headlineError,
  formTitleError,
  thankYouMessageError,
  eyebrowError,
  brandTaglineError,
  descriptionError,
  formDescriptionError,
  onHeadlineChange,
  onFormTitleChange,
  onThankYouMessageChange,
  onEyebrowChange,
  onBrandTaglineChange,
  onDescriptionChange,
  onFormDescriptionChange,
  effectiveTemplate,
  mobileLayout,
  templateError,
  logoPreviewUrl,
  generalSettingsHref,
  settingsHref,
  onTemplateChange,
  onMobileLayoutChange,
  cards,
  effectiveShowSupportingCards,
  hasReachedCardLimit,
  prefersReducedMotion,
  cardsError,
  onAddCard,
  onRemoveCard,
  onUpdateCard,
  onCardDragEnd,
  onShowSupportingCardsChange,
  showcaseImageUrl,
  showcaseImageFrame,
  showcaseImageSize,
  showcaseImageCrop,
  effectiveShowShowcaseImage,
  showcaseImageUrlError,
  showcaseImageFrameError,
  showcaseImageSizeError,
  showcaseImageCropXError,
  showcaseImageCropYError,
  showcaseImageCropZoomError,
  onShowcaseImageUrlChange,
  onShowcaseImageFrameChange,
  onShowcaseImageSizeChange,
  onShowShowcaseImageChange,
  onOpenCropDialog,
  showBusinessContact,
  businessContactPhone,
  businessContactEmail,
  businessFacebookUrl,
  businessInstagramUrl,
  businessTwitterXUrl,
  businessLinkedinUrl,
  businessContactPhoneError,
  businessContactEmailError,
  businessFacebookUrlError,
  businessInstagramUrlError,
  businessTwitterXUrlError,
  businessLinkedinUrlError,
  onShowBusinessContactChange,
  onBusinessContactPhoneChange,
  onBusinessContactEmailChange,
  onBusinessFacebookUrlChange,
  onBusinessInstagramUrlChange,
  onBusinessTwitterXUrlChange,
  onBusinessLinkedinUrlChange,
}: {
  serviceName: string;
  serviceSlug: string;
  isPending: boolean;
  nameError: string | undefined;
  slugError: string | undefined;
  settingsSlug: string;
  onServiceNameChange: Dispatch<SetStateAction<string>>;
  onServiceSlugChange: Dispatch<SetStateAction<string>>;
  headline: string;
  formTitle: string;
  thankYouMessage: string;
  eyebrow: string;
  brandTagline: string;
  description: string;
  formDescription: string;
  pageCustomizationLocked: boolean;
  plan: PlanTier;
  businessName: string;
  shortDescription: string | null;
  headlineError: string | undefined;
  formTitleError: string | undefined;
  thankYouMessageError: string | undefined;
  eyebrowError: string | undefined;
  brandTaglineError: string | undefined;
  descriptionError: string | undefined;
  formDescriptionError: string | undefined;
  onHeadlineChange: Dispatch<SetStateAction<string>>;
  onFormTitleChange: Dispatch<SetStateAction<string>>;
  onThankYouMessageChange: Dispatch<SetStateAction<string>>;
  onEyebrowChange: Dispatch<SetStateAction<string>>;
  onBrandTaglineChange: Dispatch<SetStateAction<string>>;
  onDescriptionChange: Dispatch<SetStateAction<string>>;
  onFormDescriptionChange: Dispatch<SetStateAction<string>>;
  effectiveTemplate: InquiryPageTemplate;
  mobileLayout: InquiryPageMobileLayout;
  templateError: string | undefined;
  logoPreviewUrl: string | null;
  generalSettingsHref: string | null;
  settingsHref: string;
  onTemplateChange: Dispatch<SetStateAction<InquiryPageTemplate>>;
  onMobileLayoutChange: Dispatch<SetStateAction<InquiryPageMobileLayout>>;
  cards: InquiryPageCard[];
  effectiveShowSupportingCards: boolean;
  hasReachedCardLimit: boolean;
  prefersReducedMotion: boolean;
  cardsError: string | undefined;
  onAddCard: () => void;
  onRemoveCard: (cardId: string) => void;
  onUpdateCard: (cardId: string, key: keyof InquiryPageCard, nextValue: string) => void;
  onCardDragEnd: (event: DragEndEvent) => void;
  onShowSupportingCardsChange: Dispatch<SetStateAction<boolean>>;
  showcaseImageUrl: string;
  showcaseImageFrame: InquiryPageShowcaseImageFrame;
  showcaseImageSize: InquiryPageShowcaseImageSize;
  showcaseImageCrop: InquiryPageShowcaseImageCrop;
  effectiveShowShowcaseImage: boolean;
  showcaseImageUrlError: string | undefined;
  showcaseImageFrameError: string | undefined;
  showcaseImageSizeError: string | undefined;
  showcaseImageCropXError: string | undefined;
  showcaseImageCropYError: string | undefined;
  showcaseImageCropZoomError: string | undefined;
  onShowcaseImageUrlChange: Dispatch<SetStateAction<string>>;
  onShowcaseImageFrameChange: Dispatch<SetStateAction<InquiryPageShowcaseImageFrame>>;
  onShowcaseImageSizeChange: Dispatch<SetStateAction<InquiryPageShowcaseImageSize>>;
  onShowShowcaseImageChange: Dispatch<SetStateAction<boolean>>;
  onOpenCropDialog: () => void;
  showBusinessContact: boolean;
  businessContactPhone: string;
  businessContactEmail: string;
  businessFacebookUrl: string;
  businessInstagramUrl: string;
  businessTwitterXUrl: string;
  businessLinkedinUrl: string;
  businessContactPhoneError: string | undefined;
  businessContactEmailError: string | undefined;
  businessFacebookUrlError: string | undefined;
  businessInstagramUrlError: string | undefined;
  businessTwitterXUrlError: string | undefined;
  businessLinkedinUrlError: string | undefined;
  onShowBusinessContactChange: Dispatch<SetStateAction<boolean>>;
  onBusinessContactPhoneChange: Dispatch<SetStateAction<string>>;
  onBusinessContactEmailChange: Dispatch<SetStateAction<string>>;
  onBusinessFacebookUrlChange: Dispatch<SetStateAction<string>>;
  onBusinessInstagramUrlChange: Dispatch<SetStateAction<string>>;
  onBusinessTwitterXUrlChange: Dispatch<SetStateAction<string>>;
  onBusinessLinkedinUrlChange: Dispatch<SetStateAction<string>>;
}) {
  return (
          <Accordion
            type="multiple"
            defaultValue={["basics", "content"]}
            className="flex flex-col gap-3"
          >
            <AccordionItem value="basics" data-padding="none" className="section-panel border-none p-0">
              <AccordionTrigger className="gap-4 px-5 py-4 hover:no-underline sm:px-6">
                <div className="flex flex-col gap-0.5">
                  <span className="font-heading text-base font-semibold tracking-tight text-foreground">
                    Basics
                  </span>
                  <span className="text-sm font-normal text-muted-foreground">
                    Service name and link
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-0 pb-0">
                <div className="border-t border-border/60 px-5 pt-5 pb-5 sm:px-6 sm:pb-6">
                  <BasicsSection
                    serviceName={serviceName}
                    serviceSlug={serviceSlug}
                    isPending={isPending}
                    nameError={nameError}
                    slugError={slugError}
                    settingsSlug={settingsSlug}
                    onServiceNameChange={onServiceNameChange}
                    onServiceSlugChange={onServiceSlugChange}
                  />
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="content" data-padding="none" className="section-panel border-none p-0">
              <AccordionTrigger className="gap-4 px-5 py-4 hover:no-underline sm:px-6">
                <div className="flex flex-col gap-0.5">
                  <span className="font-heading text-base font-semibold tracking-tight text-foreground">
                    Content
                  </span>
                  <span className="text-sm font-normal text-muted-foreground">
                    Headline, form heading, and page copy
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-0 pb-0">
                <div className="border-t border-border/60 px-5 pt-5 pb-5 sm:px-6 sm:pb-6">
                  <ContentSection
                    headline={headline}
                    formTitle={formTitle}
                    thankYouMessage={thankYouMessage}
                    eyebrow={eyebrow}
                    brandTagline={brandTagline}
                    description={description}
                    formDescription={formDescription}
                    isPending={isPending}
                    pageCustomizationLocked={pageCustomizationLocked}
                    plan={plan}
                    businessName={businessName}
                    shortDescription={shortDescription}
                    headlineError={headlineError}
                    formTitleError={formTitleError}
                    thankYouMessageError={thankYouMessageError}
                    eyebrowError={eyebrowError}
                    brandTaglineError={brandTaglineError}
                    descriptionError={descriptionError}
                    formDescriptionError={formDescriptionError}
                    onHeadlineChange={onHeadlineChange}
                    onFormTitleChange={onFormTitleChange}
                    onThankYouMessageChange={onThankYouMessageChange}
                    onEyebrowChange={onEyebrowChange}
                    onBrandTaglineChange={onBrandTaglineChange}
                    onDescriptionChange={onDescriptionChange}
                    onFormDescriptionChange={onFormDescriptionChange}
                  />
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="layout" data-padding="none" className="section-panel border-none p-0">
              <AccordionTrigger className="gap-4 px-5 py-4 hover:no-underline sm:px-6">
                <div className="flex flex-col gap-0.5">
                  <span className="font-heading text-base font-semibold tracking-tight text-foreground">
                    Layout
                  </span>
                  <span className="text-sm font-normal text-muted-foreground">
                    Template, mobile layout, and branding
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-0 pb-0">
                <div className="border-t border-border/60 px-5 pt-5 pb-5 sm:px-6 sm:pb-6">
                  <LayoutSection
                    effectiveTemplate={effectiveTemplate}
                    mobileLayout={mobileLayout}
                    isPending={isPending}
                    pageCustomizationLocked={pageCustomizationLocked}
                    plan={plan}
                    templateError={templateError}
                    logoPreviewUrl={logoPreviewUrl}
                    generalSettingsHref={generalSettingsHref}
                    settingsHref={settingsHref}
                    businessName={businessName}
                    onTemplateChange={onTemplateChange}
                    onMobileLayoutChange={onMobileLayoutChange}
                  />
                </div>
              </AccordionContent>
            </AccordionItem>

            {(effectiveTemplate !== "no_supporting_cards" || pageCustomizationLocked) ? (
              <AccordionItem value="cards" data-padding="none" className="section-panel border-none p-0">
                <AccordionTrigger className="gap-4 px-5 py-4 hover:no-underline sm:px-6">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-heading text-base font-semibold tracking-tight text-foreground">
                      Supporting cards
                    </span>
                    <span className="text-sm font-normal text-muted-foreground">
                      Short prompts shown beside the form
                      {cards.length > 0 ? ` · ${cards.length} card${cards.length === 1 ? "" : "s"}` : ""}
                    </span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-0 pb-0">
                  <div className="border-t border-border/60 px-5 pt-5 pb-5 sm:px-6 sm:pb-6">
                    <CardsSection
                      cards={cards}
                      effectiveShowSupportingCards={effectiveShowSupportingCards}
                      isPending={isPending}
                      pageCustomizationLocked={pageCustomizationLocked}
                      plan={plan}
                      hasReachedCardLimit={hasReachedCardLimit}
                      prefersReducedMotion={prefersReducedMotion}
                      cardsError={cardsError}
                      onAddCard={onAddCard}
                      onRemoveCard={onRemoveCard}
                      onUpdateCard={onUpdateCard}
                      onCardDragEnd={onCardDragEnd}
                      onShowSupportingCardsChange={onShowSupportingCardsChange}
                    />
                  </div>
                </AccordionContent>
              </AccordionItem>
            ) : null}

            <AccordionItem value="showcase" data-padding="none" className="section-panel border-none p-0">
              <AccordionTrigger className="gap-4 px-5 py-4 hover:no-underline sm:px-6">
                <div className="flex flex-col gap-0.5">
                  <span className="font-heading text-base font-semibold tracking-tight text-foreground">
                    Showcase image
                  </span>
                  <span className="text-sm font-normal text-muted-foreground">
                    {effectiveShowShowcaseImage && showcaseImageUrl.trim()
                      ? "Image visible on public page"
                      : "Optional hero image"}
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-0 pb-0">
                <div className="border-t border-border/60 px-5 pt-5 pb-5 sm:px-6 sm:pb-6">
                  <ShowcaseSection
                    showcaseImageUrl={showcaseImageUrl}
                    showcaseImageFrame={showcaseImageFrame}
                    showcaseImageSize={showcaseImageSize}
                    showcaseImageCrop={showcaseImageCrop}
                    effectiveShowShowcaseImage={effectiveShowShowcaseImage}
                    isPending={isPending}
                    pageCustomizationLocked={pageCustomizationLocked}
                    plan={plan}
                    showcaseImageUrlError={showcaseImageUrlError}
                    showcaseImageFrameError={showcaseImageFrameError}
                    showcaseImageSizeError={showcaseImageSizeError}
                    cropError={null}
                    showcaseImageCropXError={showcaseImageCropXError}
                    showcaseImageCropYError={showcaseImageCropYError}
                    showcaseImageCropZoomError={showcaseImageCropZoomError}
                    onShowcaseImageUrlChange={onShowcaseImageUrlChange}
                    onShowcaseImageFrameChange={onShowcaseImageFrameChange}
                    onShowcaseImageSizeChange={onShowcaseImageSizeChange}
                    onShowShowcaseImageChange={onShowShowcaseImageChange}
                    onOpenCropDialog={onOpenCropDialog}
                  />
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="contact" data-padding="none" className="section-panel border-none p-0">
              <AccordionTrigger className="gap-4 px-5 py-4 hover:no-underline sm:px-6">
                <div className="flex flex-col gap-0.5">
                  <span className="font-heading text-base font-semibold tracking-tight text-foreground">
                    Business contact
                  </span>
                  <span className="text-sm font-normal text-muted-foreground">
                    {showBusinessContact
                      ? "Shown on the public form"
                      : "Hidden from public page"}
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-0 pb-0">
                <div className="border-t border-border/60 px-5 pt-5 pb-5 sm:px-6 sm:pb-6">
                  <ContactSection
                    showBusinessContact={showBusinessContact}
                    businessContactPhone={businessContactPhone}
                    businessContactEmail={businessContactEmail}
                    businessFacebookUrl={businessFacebookUrl}
                    businessInstagramUrl={businessInstagramUrl}
                    businessTwitterXUrl={businessTwitterXUrl}
                    businessLinkedinUrl={businessLinkedinUrl}
                    isPending={isPending}
                    businessContactPhoneError={businessContactPhoneError}
                    businessContactEmailError={businessContactEmailError}
                    businessFacebookUrlError={businessFacebookUrlError}
                    businessInstagramUrlError={businessInstagramUrlError}
                    businessTwitterXUrlError={businessTwitterXUrlError}
                    businessLinkedinUrlError={businessLinkedinUrlError}
                    onShowBusinessContactChange={onShowBusinessContactChange}
                    onBusinessContactPhoneChange={onBusinessContactPhoneChange}
                    onBusinessContactEmailChange={onBusinessContactEmailChange}
                    onBusinessFacebookUrlChange={onBusinessFacebookUrlChange}
                    onBusinessInstagramUrlChange={onBusinessInstagramUrlChange}
                    onBusinessTwitterXUrlChange={onBusinessTwitterXUrlChange}
                    onBusinessLinkedinUrlChange={onBusinessLinkedinUrlChange}
                  />
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
  );
}
