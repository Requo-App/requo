"use client";

import {
  useEffect,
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
  type InquiryPageShowcaseImageCrop,
} from "@/features/inquiries/page-config";
import type {
  ServicePageActionState,
  ServicePagePreviewDraft,
  ServicePageSettingsView,
} from "@/features/settings/types";
import { isInquiryPageCustomizationLocked } from "@/features/inquiries/plan-rules";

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

import { useServicePageCards } from "./use-service-page-cards";
import {
  normalizeOptionalTextDraft,
  useServicePageDraft,
} from "./use-service-page-draft";

export { normalizeOptionalTextDraft };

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
  const [isCropDialogOpen, setIsCropDialogOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const {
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
  } = useServicePageDraft({
    formRef,
    pageCustomizationLocked,
    settings,
    setIsCropDialogOpen,
    onDraftChange,
  });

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

  const { addCard, handleCardDragEnd, hasReachedCardLimit, removeCard, updateCard } =
    useServicePageCards({
      cards,
      initialCardsSerialized,
      prefersReducedMotion,
      setCards,
    });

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

