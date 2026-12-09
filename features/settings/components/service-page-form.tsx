"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Eye } from "lucide-react";

import { FloatingFormActions } from "@/components/shared/floating-form-actions";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";
import { Button } from "@/components/ui/button";
import { getFieldError } from "@/lib/action-state";
import {
  createInquiryPageBusinessContact,
  maxInquiryPageCards,
  type InquiryPageCard,
  type InquiryPageMobileLayout,
  type InquiryPageShowcaseImageCrop,
  type InquiryPageShowcaseImageFrame,
  type InquiryPageShowcaseImageSize,
  type InquiryPageTemplate,
} from "@/features/inquiries/page-config";
import type {
  ServicePageActionState,
  ServicePagePreviewDraft,
  ServicePageSettingsView,
} from "@/features/settings/types";
import { isInquiryPageCustomizationLocked } from "@/features/inquiries/plan-rules";
import { prefixedId } from "@/lib/ids";
import type { DragEndEvent } from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";

import {
  CropDialog,
} from "./service-page-sections";

import { ServicePageHiddenInputs } from "./service-page-form-hidden-inputs";
import { ServicePageAccordion } from "./service-page-form-accordion";

type ServicePageFormProps = {
  action: (
    state: ServicePageActionState,
    formData: FormData,
  ) => Promise<ServicePageActionState>;
  settings: ServicePageSettingsView;
  logoPreviewUrl: string | null;
  generalSettingsHref: string | null;
  settingsHref: string;
  onDraftChange: (draft: ServicePagePreviewDraft) => void;
  onPreview: () => void;
};

const initialState: ServicePageActionState = {};

export function ServicePageForm({
  action,
  settings,
  logoPreviewUrl,
  generalSettingsHref,
  settingsHref,
  onDraftChange,
  onPreview,
}: ServicePageFormProps) {
  const { scheduleRefresh } = useDeferredRefresh();
  const [state, formAction, isPending] = useActionStateWithSonner(
    action,
    initialState,
  );
  const pageCustomizationLocked = isInquiryPageCustomizationLocked(
    settings.plan,
  );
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
  const [isCropDialogOpen, setIsCropDialogOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const fieldErrors = state.fieldErrors;
  const nameError = getFieldError(fieldErrors, "name");
  const slugError = getFieldError(fieldErrors, "slug");
  const templateError = getFieldError(fieldErrors, "template");
  const eyebrowError = getFieldError(fieldErrors, "eyebrow");
  const headlineError = getFieldError(fieldErrors, "headline");
  const descriptionError = getFieldError(fieldErrors, "description");
  const brandTaglineError = getFieldError(fieldErrors, "brandTagline");
  const formTitleError = getFieldError(fieldErrors, "formTitle");
  const formDescriptionError = getFieldError(fieldErrors, "formDescription");
  const thankYouMessageError = getFieldError(fieldErrors, "thankYouMessage");
  const businessContactPhoneError = getFieldError(
    fieldErrors,
    "businessContactPhone",
  );
  const businessContactEmailError = getFieldError(
    fieldErrors,
    "businessContactEmail",
  );
  const businessFacebookUrlError = getFieldError(
    fieldErrors,
    "businessFacebookUrl",
  );
  const businessInstagramUrlError = getFieldError(
    fieldErrors,
    "businessInstagramUrl",
  );
  const businessTwitterXUrlError = getFieldError(
    fieldErrors,
    "businessTwitterXUrl",
  );
  const businessLinkedinUrlError = getFieldError(
    fieldErrors,
    "businessLinkedinUrl",
  );
  const showcaseImageUrlError = getFieldError(fieldErrors, "showcaseImageUrl");
  const showcaseImageFrameError = getFieldError(fieldErrors, "showcaseImageFrame");
  const showcaseImageSizeError = getFieldError(fieldErrors, "showcaseImageSize");
  const showcaseImageCropXError = getFieldError(fieldErrors, "showcaseImageCropX");
  const showcaseImageCropYError = getFieldError(fieldErrors, "showcaseImageCropY");
  const showcaseImageCropZoomError = getFieldError(fieldErrors, "showcaseImageCropZoom");
  const cardsError = getFieldError(fieldErrors, "cards");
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
  const [shouldRenderFloatingActions, setShouldRenderFloatingActions] = useState(false);
  const [floatingActionsState, setFloatingActionsState] = useState<"open" | "closed">(
    "closed",
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (!state.success) {
      return;
    }

    scheduleRefresh();
  }, [scheduleRefresh, state.success]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPrefersReducedMotion(mediaQuery.matches);
    update();
    mediaQuery.addEventListener("change", update);
    return () => mediaQuery.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (hasUnsavedChanges) {
      queueMicrotask(() => {
        setShouldRenderFloatingActions(true);
        setFloatingActionsState("open");
      });
      return;
    }

    queueMicrotask(() => {
      setFloatingActionsState("closed");
    });
    const timeout = window.setTimeout(
      () => setShouldRenderFloatingActions(false),
      prefersReducedMotion ? 0 : 180,
    );
    return () => window.clearTimeout(timeout);
  }, [hasUnsavedChanges, prefersReducedMotion]);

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

  const hasReachedCardLimit = cards.length >= maxInquiryPageCards;

  function updateCard(
    cardId: string,
    key: keyof InquiryPageCard,
    nextValue: string,
  ) {
    setCards((currentCards) =>
      currentCards.map((card) =>
        card.id === cardId ? { ...card, [key]: nextValue } : card,
      ),
    );
  }

  function removeCard(cardId: string) {
    setCards((currentCards) => currentCards.filter((card) => card.id !== cardId));
  }

  function addCard() {
    if (hasReachedCardLimit) {
      return;
    }

    setCards((currentCards) => [
      ...currentCards,
      {
        id: prefixedId("card"),
        title: "",
        description: "",
        icon: "details",
      },
    ]);
  }

  function handleCardDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    setCards((currentCards) => {
      const activeIndex = currentCards.findIndex((card) => card.id === active.id);
      const overIndex = currentCards.findIndex((card) => card.id === over.id);

      if (activeIndex < 0 || overIndex < 0) {
        return currentCards;
      }

      return arrayMove(currentCards, activeIndex, overIndex);
    });
  }

  function handleOpenCropDialog() {
    const trimmedUrl = showcaseImageUrl.trim();

    if (!trimmedUrl) {
      return;
    }

    setIsCropDialogOpen(true);
  }

  function handleCropApply(crop: InquiryPageShowcaseImageCrop) {
    setShowcaseImageCrop(crop);
  }

  function handleCancelChanges() {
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
    setIsCropDialogOpen(false);
  }

  return (
    <form
      action={formAction}
      className="form-stack pb-28"
      ref={formRef}
    >
      <ServicePageHiddenInputs
        businessType={settings.businessType}
        cards={cards}
        effectiveShowShowcaseImage={effectiveShowShowcaseImage}
        effectiveShowSupportingCards={effectiveShowSupportingCards}
        effectiveTemplate={effectiveTemplate}
        mobileLayout={mobileLayout}
        publicInquiryEnabled={settings.publicInquiryEnabled}
        showBusinessContact={showBusinessContact}
        showcaseImageCrop={showcaseImageCrop}
        showcaseImageFrame={showcaseImageFrame}
        showcaseImageSize={showcaseImageSize}
        showcaseImageUrl={showcaseImageUrl}
      />

      <div className="flex flex-col gap-5 sm:gap-6">
        <div className="flex flex-col gap-1.5 sm:px-2">
          <h2 className="font-heading text-lg font-semibold tracking-tight text-foreground">
            Page
          </h2>
          <p className="text-sm leading-6 text-muted-foreground">
            Edit what customers see on the public inquiry page.
          </p>
        </div>

        <ServicePageAccordion
          brandTagline={brandTagline}
          brandTaglineError={brandTaglineError}
          businessContactEmail={businessContactEmail}
          businessContactEmailError={businessContactEmailError}
          businessContactPhone={businessContactPhone}
          businessContactPhoneError={businessContactPhoneError}
          businessFacebookUrl={businessFacebookUrl}
          businessFacebookUrlError={businessFacebookUrlError}
          businessInstagramUrl={businessInstagramUrl}
          businessInstagramUrlError={businessInstagramUrlError}
          businessLinkedinUrl={businessLinkedinUrl}
          businessLinkedinUrlError={businessLinkedinUrlError}
          businessName={settings.name}
          businessTwitterXUrl={businessTwitterXUrl}
          businessTwitterXUrlError={businessTwitterXUrlError}
          cards={cards}
          cardsError={cardsError}
          description={description}
          descriptionError={descriptionError}
          effectiveShowShowcaseImage={effectiveShowShowcaseImage}
          effectiveShowSupportingCards={effectiveShowSupportingCards}
          effectiveTemplate={effectiveTemplate}
          eyebrow={eyebrow}
          eyebrowError={eyebrowError}
          formDescription={formDescription}
          formDescriptionError={formDescriptionError}
          formTitle={formTitle}
          formTitleError={formTitleError}
          generalSettingsHref={generalSettingsHref}
          hasReachedCardLimit={hasReachedCardLimit}
          headline={headline}
          headlineError={headlineError}
          isPending={isPending}
          logoPreviewUrl={logoPreviewUrl}
          mobileLayout={mobileLayout}
          nameError={nameError}
          onAddCard={addCard}
          onBrandTaglineChange={setBrandTagline}
          onBusinessContactEmailChange={setBusinessContactEmail}
          onBusinessContactPhoneChange={setBusinessContactPhone}
          onBusinessFacebookUrlChange={setBusinessFacebookUrl}
          onBusinessInstagramUrlChange={setBusinessInstagramUrl}
          onBusinessLinkedinUrlChange={setBusinessLinkedinUrl}
          onBusinessTwitterXUrlChange={setBusinessTwitterXUrl}
          onCardDragEnd={handleCardDragEnd}
          onDescriptionChange={setDescription}
          onEyebrowChange={setEyebrow}
          onFormDescriptionChange={setFormDescription}
          onFormTitleChange={setFormTitle}
          onHeadlineChange={setHeadline}
          onMobileLayoutChange={setMobileLayout}
          onOpenCropDialog={handleOpenCropDialog}
          onRemoveCard={removeCard}
          onServiceNameChange={setServiceName}
          onServiceSlugChange={setServiceSlug}
          onShowBusinessContactChange={setShowBusinessContact}
          onShowShowcaseImageChange={setShowShowcaseImage}
          onShowSupportingCardsChange={setShowSupportingCards}
          onShowcaseImageFrameChange={setShowcaseImageFrame}
          onShowcaseImageSizeChange={setShowcaseImageSize}
          onShowcaseImageUrlChange={setShowcaseImageUrl}
          onTemplateChange={setTemplate}
          onThankYouMessageChange={setThankYouMessage}
          onUpdateCard={updateCard}
          pageCustomizationLocked={pageCustomizationLocked}
          plan={settings.plan}
          prefersReducedMotion={prefersReducedMotion}
          serviceName={serviceName}
          serviceSlug={serviceSlug}
          settingsHref={settingsHref}
          settingsSlug={settings.slug}
          shortDescription={settings.shortDescription}
          showcaseImageCrop={showcaseImageCrop}
          showcaseImageCropXError={showcaseImageCropXError}
          showcaseImageCropYError={showcaseImageCropYError}
          showcaseImageCropZoomError={showcaseImageCropZoomError}
          showcaseImageFrame={showcaseImageFrame}
          showcaseImageFrameError={showcaseImageFrameError}
          showcaseImageSize={showcaseImageSize}
          showcaseImageSizeError={showcaseImageSizeError}
          showcaseImageUrl={showcaseImageUrl}
          showcaseImageUrlError={showcaseImageUrlError}
          showBusinessContact={showBusinessContact}
          slugError={slugError}
          templateError={templateError}
          thankYouMessage={thankYouMessage}
          thankYouMessageError={thankYouMessageError}
        />
      </div>

      <FloatingFormActions
        extraAction={
          <Button disabled={isPending} onClick={onPreview} type="button" variant="outline">
            <Eye data-icon="inline-start" />
            Preview
          </Button>
        }
        isPending={isPending}
        onCancel={handleCancelChanges}
        stackActionsOnMobile
        state={floatingActionsState}
        visible={shouldRenderFloatingActions}
      />

      <CropDialog
        isOpen={isCropDialogOpen}
        showcaseImageUrl={showcaseImageUrl}
        showcaseImageFrame={showcaseImageFrame}
        showcaseImageCrop={showcaseImageCrop}
        onClose={() => setIsCropDialogOpen(false)}
        onApply={handleCropApply}
      />
    </form>
  );
}

export function normalizeOptionalTextDraft(value: string) {
  const trimmedValue = value.trim();
  return trimmedValue ? trimmedValue : undefined;
}
