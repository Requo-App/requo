"use client";

import { useEffect, useMemo, useState } from "react";

import {
  createInquiryPageBusinessContact,
  type InquiryPageCard,
  type InquiryPageMobileLayout,
  type InquiryPageShowcaseImageCrop,
  type InquiryPageShowcaseImageFrame,
  type InquiryPageShowcaseImageSize,
  type InquiryPageTemplate,
} from "@/features/inquiries/page-config";
import type {
  ServicePagePreviewDraft,
  ServicePageSettingsView,
} from "@/features/settings/types";

/** Trim a draft text value; blank becomes undefined (the dirty-check and
 * preview-draft normalization predicate). */
export function normalizeOptionalTextDraft(value: string) {
  const trimmedValue = value.trim();
  return trimmedValue ? trimmedValue : undefined;
}

/** All controlled draft fields for the service page form, the
 * customization-lock effective values, dirty-checking against the
 * initial settings, and the preview-draft sync effect. */
export function useServicePageDraft({
  formRef,
  pageCustomizationLocked,
  settings,
  setIsCropDialogOpen,
  onDraftChange,
}: {
  formRef: { current: HTMLFormElement | null };
  pageCustomizationLocked: boolean;
  settings: ServicePageSettingsView;
  setIsCropDialogOpen: (open: boolean) => void;
  onDraftChange: (draft: ServicePagePreviewDraft) => void;
}) {
  const [serviceName, setServiceName] = useState(settings.serviceName);
  const [serviceSlug, setServiceSlug] = useState(settings.serviceSlug);
  const [template, setTemplate] = useState<InquiryPageTemplate>(
    pageCustomizationLocked
      ? "no_supporting_cards"
      : settings.inquiryPageConfig.template,
  );
  const [mobileLayout, setMobileLayout] = useState<InquiryPageMobileLayout>(
    settings.inquiryPageConfig.mobileLayout ?? "full",
  );
  const [showSupportingCards, setShowSupportingCards] = useState(
    pageCustomizationLocked ? false : settings.inquiryPageConfig.showSupportingCards,
  );
  const [showShowcaseImage, setShowShowcaseImage] = useState(
    pageCustomizationLocked ? false : settings.inquiryPageConfig.showShowcaseImage,
  );
  const [showBusinessContact, setShowBusinessContact] = useState(
    settings.inquiryPageConfig.showBusinessContact,
  );
  const [cards, setCards] = useState<InquiryPageCard[]>(
    settings.inquiryPageConfig.cards,
  );
  const [eyebrow, setEyebrow] = useState(
    settings.inquiryPageConfig.eyebrow ?? "",
  );
  const [brandTagline, setBrandTagline] = useState(
    settings.inquiryPageConfig.brandTagline ?? "",
  );
  const [headline, setHeadline] = useState(settings.inquiryPageConfig.headline);
  const [description, setDescription] = useState(
    settings.inquiryPageConfig.description ?? "",
  );
  const [formTitle, setFormTitle] = useState(settings.inquiryPageConfig.formTitle);
  const [formDescription, setFormDescription] = useState(
    settings.inquiryPageConfig.formDescription ?? "",
  );
  const [thankYouMessage, setThankYouMessage] = useState(
    settings.inquiryPageConfig.thankYouMessage ?? "",
  );
  const [businessContactPhone, setBusinessContactPhone] = useState(
    settings.inquiryPageConfig.businessContact?.phone ?? "",
  );
  const [businessContactEmail, setBusinessContactEmail] = useState(
    settings.inquiryPageConfig.businessContact?.email ?? "",
  );
  const [businessFacebookUrl, setBusinessFacebookUrl] = useState(
    settings.inquiryPageConfig.businessContact?.socialLinks?.facebook ?? "",
  );
  const [businessInstagramUrl, setBusinessInstagramUrl] = useState(
    settings.inquiryPageConfig.businessContact?.socialLinks?.instagram ?? "",
  );
  const [businessTwitterXUrl, setBusinessTwitterXUrl] = useState(
    settings.inquiryPageConfig.businessContact?.socialLinks?.twitterX ?? "",
  );
  const [businessLinkedinUrl, setBusinessLinkedinUrl] = useState(
    settings.inquiryPageConfig.businessContact?.socialLinks?.linkedin ?? "",
  );
  const [showcaseImageUrl, setShowcaseImageUrl] = useState(
    settings.inquiryPageConfig.showcaseImage?.url ?? "",
  );
  const [showcaseImageFrame, setShowcaseImageFrame] =
    useState<InquiryPageShowcaseImageFrame>(
      settings.inquiryPageConfig.showcaseImage?.frame ?? "landscape",
    );
  const [showcaseImageSize, setShowcaseImageSize] =
    useState<InquiryPageShowcaseImageSize>(
      settings.inquiryPageConfig.showcaseImage?.size ?? "standard",
    );
  const [showcaseImageCrop, setShowcaseImageCrop] =
    useState<InquiryPageShowcaseImageCrop>(
      settings.inquiryPageConfig.showcaseImage?.crop ?? {
        x: 0,
        y: 0,
        zoom: 1,
      },
    );

  const effectiveTemplate = pageCustomizationLocked
    ? "no_supporting_cards"
    : template;
  const effectiveShowSupportingCards = pageCustomizationLocked
    ? false
    : showSupportingCards;
  const effectiveShowShowcaseImage = pageCustomizationLocked
    ? false
    : showShowcaseImage;
  const initialCardsSerialized = useMemo(
    () => JSON.stringify(settings.inquiryPageConfig.cards),
    [settings.inquiryPageConfig.cards],
  );
  const hasControlledChanges =
    serviceName !== settings.serviceName ||
    serviceSlug !== settings.serviceSlug ||
    (!pageCustomizationLocked &&
      template !== settings.inquiryPageConfig.template) ||
    mobileLayout !== (settings.inquiryPageConfig.mobileLayout ?? "full") ||
    (!pageCustomizationLocked &&
      showSupportingCards !== settings.inquiryPageConfig.showSupportingCards) ||
    (!pageCustomizationLocked &&
      showShowcaseImage !== settings.inquiryPageConfig.showShowcaseImage) ||
    showBusinessContact !== settings.inquiryPageConfig.showBusinessContact ||
    eyebrow !== (settings.inquiryPageConfig.eyebrow ?? "") ||
    brandTagline !== (settings.inquiryPageConfig.brandTagline ?? "") ||
    headline.trim() !== settings.inquiryPageConfig.headline ||
    normalizeOptionalTextDraft(description) !==
      (settings.inquiryPageConfig.description ?? "") ||
    formTitle.trim() !== settings.inquiryPageConfig.formTitle ||
    normalizeOptionalTextDraft(formDescription) !==
      (settings.inquiryPageConfig.formDescription ?? "") ||
    normalizeOptionalTextDraft(thankYouMessage) !==
      (settings.inquiryPageConfig.thankYouMessage ?? "") ||
    businessContactPhone !==
      (settings.inquiryPageConfig.businessContact?.phone ?? "") ||
    businessContactEmail !==
      (settings.inquiryPageConfig.businessContact?.email ?? "") ||
    businessFacebookUrl !==
      (settings.inquiryPageConfig.businessContact?.socialLinks?.facebook ?? "") ||
    businessInstagramUrl !==
      (settings.inquiryPageConfig.businessContact?.socialLinks?.instagram ?? "") ||
    businessTwitterXUrl !==
      (settings.inquiryPageConfig.businessContact?.socialLinks?.twitterX ?? "") ||
    businessLinkedinUrl !==
      (settings.inquiryPageConfig.businessContact?.socialLinks?.linkedin ?? "") ||
    (!pageCustomizationLocked &&
      showcaseImageUrl !==
        (settings.inquiryPageConfig.showcaseImage?.url ?? "")) ||
    (!pageCustomizationLocked &&
      showcaseImageFrame !==
        (settings.inquiryPageConfig.showcaseImage?.frame ?? "landscape")) ||
    (!pageCustomizationLocked &&
      showcaseImageSize !==
        (settings.inquiryPageConfig.showcaseImage?.size ?? "standard")) ||
    (!pageCustomizationLocked &&
      JSON.stringify(showcaseImageCrop) !==
        JSON.stringify(
          settings.inquiryPageConfig.showcaseImage?.crop ?? {
            x: 0,
            y: 0,
            zoom: 1,
          },
        )) ||
    (!pageCustomizationLocked && JSON.stringify(cards) !== initialCardsSerialized);
  const hasUnsavedChanges = hasControlledChanges;

  const draftBusinessContact = useMemo(
    () =>
      createInquiryPageBusinessContact({
        phone: businessContactPhone,
        email: businessContactEmail,
        socialLinks: {
          facebook: businessFacebookUrl,
          instagram: businessInstagramUrl,
          twitterX: businessTwitterXUrl,
          linkedin: businessLinkedinUrl,
        },
      }),
    [
      businessContactEmail,
      businessContactPhone,
      businessFacebookUrl,
      businessInstagramUrl,
      businessLinkedinUrl,
      businessTwitterXUrl,
    ],
  );

  const draftInquiryPageConfig = useMemo(
    () => ({
      template: effectiveTemplate,
      mobileLayout,
      showSupportingCards: effectiveShowSupportingCards,
      showShowcaseImage: effectiveShowShowcaseImage,
      showBusinessContact,
      cards,
      eyebrow: normalizeOptionalTextDraft(eyebrow),
      brandTagline: normalizeOptionalTextDraft(brandTagline),
      headline: headline.trim(),
      description: normalizeOptionalTextDraft(description),
      formTitle: formTitle.trim(),
      formDescription: normalizeOptionalTextDraft(formDescription),
      thankYouMessage: normalizeOptionalTextDraft(thankYouMessage),
      businessContact: draftBusinessContact,
      showcaseImage: showcaseImageUrl.trim()
        ? {
            url: showcaseImageUrl.trim(),
            frame: showcaseImageFrame,
            size: showcaseImageSize,
            crop: showcaseImageCrop,
          }
        : undefined,
    }),
    [
      brandTagline,
      cards,
      description,
      draftBusinessContact,
      effectiveShowShowcaseImage,
      effectiveShowSupportingCards,
      effectiveTemplate,
      eyebrow,
      formDescription,
      formTitle,
      headline,
      mobileLayout,
      showBusinessContact,
      showcaseImageCrop,
      showcaseImageFrame,
      showcaseImageSize,
      showcaseImageUrl,
      thankYouMessage,
    ],
  );

  useEffect(() => {
    onDraftChange({
      businessType: settings.businessType,
      serviceName,
      serviceSlug,
      publicInquiryEnabled: settings.publicInquiryEnabled,
      inquiryPageConfig: draftInquiryPageConfig,
    });
  }, [
    draftInquiryPageConfig,
    serviceName,
    serviceSlug,
    onDraftChange,
    settings.businessType,
    settings.publicInquiryEnabled,
  ]);

  const handleCancelChanges = () => {
    formRef.current?.reset();
    setServiceName(settings.serviceName);
    setServiceSlug(settings.serviceSlug);
    setTemplate(
      pageCustomizationLocked
        ? "no_supporting_cards"
        : settings.inquiryPageConfig.template,
    );
    setMobileLayout(settings.inquiryPageConfig.mobileLayout ?? "full");
    setShowSupportingCards(
      pageCustomizationLocked
        ? false
        : settings.inquiryPageConfig.showSupportingCards,
    );
    setShowShowcaseImage(
      pageCustomizationLocked
        ? false
        : settings.inquiryPageConfig.showShowcaseImage,
    );
    setShowBusinessContact(settings.inquiryPageConfig.showBusinessContact);
    setCards(settings.inquiryPageConfig.cards);
    setEyebrow(settings.inquiryPageConfig.eyebrow ?? "");
    setBrandTagline(settings.inquiryPageConfig.brandTagline ?? "");
    setHeadline(settings.inquiryPageConfig.headline);
    setDescription(settings.inquiryPageConfig.description ?? "");
    setFormTitle(settings.inquiryPageConfig.formTitle);
    setFormDescription(settings.inquiryPageConfig.formDescription ?? "");
    setThankYouMessage(settings.inquiryPageConfig.thankYouMessage ?? "");
    setBusinessContactPhone(
      settings.inquiryPageConfig.businessContact?.phone ?? "",
    );
    setBusinessContactEmail(
      settings.inquiryPageConfig.businessContact?.email ?? "",
    );
    setBusinessFacebookUrl(
      settings.inquiryPageConfig.businessContact?.socialLinks?.facebook ?? "",
    );
    setBusinessInstagramUrl(
      settings.inquiryPageConfig.businessContact?.socialLinks?.instagram ?? "",
    );
    setBusinessTwitterXUrl(
      settings.inquiryPageConfig.businessContact?.socialLinks?.twitterX ?? "",
    );
    setBusinessLinkedinUrl(
      settings.inquiryPageConfig.businessContact?.socialLinks?.linkedin ?? "",
    );
    setShowcaseImageUrl(settings.inquiryPageConfig.showcaseImage?.url ?? "");
    setShowcaseImageFrame(
      settings.inquiryPageConfig.showcaseImage?.frame ?? "landscape",
    );
    setShowcaseImageSize(
      settings.inquiryPageConfig.showcaseImage?.size ?? "standard",
    );
    setShowcaseImageCrop(
      settings.inquiryPageConfig.showcaseImage?.crop ?? {
        x: 0,
        y: 0,
        zoom: 1,
      },
    );
  };

  return {
    brandTagline,
    businessContactEmail,
    businessContactPhone,
    businessFacebookUrl,
    businessInstagramUrl,
    businessLinkedinUrl,
    businessTwitterXUrl,
    cards,
    description,
    draftBusinessContact,
    draftInquiryPageConfig,
    effectiveShowShowcaseImage,
    effectiveShowSupportingCards,
    effectiveTemplate,
    eyebrow,
    formDescription,
    formTitle,
    handleCancelChanges,
    hasControlledChanges,
    hasUnsavedChanges,
    headline,
    initialCardsSerialized,
    mobileLayout,
    serviceName,
    serviceSlug,
    setBrandTagline,
    setBusinessContactEmail,
    setBusinessContactPhone,
    setBusinessFacebookUrl,
    setBusinessInstagramUrl,
    setBusinessLinkedinUrl,
    setBusinessTwitterXUrl,
    setCards,
    setDescription,
    setEyebrow,
    setFormDescription,
    setFormTitle,
    setHeadline,
    setMobileLayout,
    setServiceName,
    setServiceSlug,
    setShowBusinessContact,
    setShowShowcaseImage,
    setShowSupportingCards,
    setShowcaseImageCrop,
    setShowcaseImageFrame,
    setShowcaseImageSize,
    setShowcaseImageUrl,
    setTemplate,
    setThankYouMessage,
    showBusinessContact,
    showShowcaseImage,
    showSupportingCards,
    showcaseImageCrop,
    showcaseImageFrame,
    showcaseImageSize,
    showcaseImageUrl,
    template,
    thankYouMessage,
  };
}
