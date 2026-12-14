"use client";

import { useCallback, useMemo, useState } from "react";

import { createPublicInquiryPreviewBusiness } from "@/features/inquiries/preview-business";
import type { PublicInquiryBusiness } from "@/features/inquiries/types";
import type {
  ServiceEditorView,
  ServicePagePreviewDraft,
  ServicePreviewDraft,
} from "@/features/settings/types";

/**
 * Editor preview drafts: local form/page drafts that follow server-side
 * config changes per-tab, plus the composed preview snapshot.
 */
export function useServiceEditorDrafts(settings: ServiceEditorView) {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [formDraft, setFormDraft] = useState(() =>
    createFormPreviewDraft(settings),
  );
  const [pageDraft, setPageDraft] = useState(() =>
    createPagePreviewDraft(settings),
  );

  // The editor keeps local drafts so the preview can show unsaved edits.
  // Those drafts have to follow the server when the server changes them —
  // applying template defaults replaces the stored form and page config, and
  // the editor must not keep showing (or re-saving) the old values.
  //
  // The two tabs are tracked separately so saving one tab never discards
  // unsaved work in the other.
  const formServerSignature = useMemo(
    () =>
      JSON.stringify({
        inquiryFormConfig: settings.inquiryFormConfig,
        businessType: settings.businessType,
      }),
    [settings.inquiryFormConfig, settings.businessType],
  );
  const pageServerSignature = useMemo(
    () =>
      JSON.stringify({
        inquiryPageConfig: settings.inquiryPageConfig,
        businessType: settings.businessType,
        serviceName: settings.serviceName,
        serviceSlug: settings.serviceSlug,
      }),
    [
      settings.inquiryPageConfig,
      settings.businessType,
      settings.serviceName,
      settings.serviceSlug,
    ],
  );
  const [seenFormSignature, setSeenFormSignature] = useState(
    formServerSignature,
  );
  const [seenPageSignature, setSeenPageSignature] = useState(
    pageServerSignature,
  );

  // Adjust the drafts during render rather than in an effect: React re-runs
  // the component immediately, so the drafts and the server config land in
  // the same commit instead of flashing stale values first.
  if (seenFormSignature !== formServerSignature) {
    setSeenFormSignature(formServerSignature);
    setFormDraft(createFormPreviewDraft(settings));
  }

  if (seenPageSignature !== pageServerSignature) {
    setSeenPageSignature(pageServerSignature);
    setPageDraft(createPagePreviewDraft(settings));
  }
  const previewLogoUrl = useMemo(
    () =>
      settings.logoStoragePath
        ? `/api/public/businesses/${settings.slug}/logo?v=${settings.updatedAt.getTime()}`
        : null,
    [settings.logoStoragePath, settings.slug, settings.updatedAt],
  );
  const previewSnapshot = useMemo(
    () =>
      createPreviewSnapshot({
        formDraft,
        pageDraft,
        previewLogoUrl,
        settings,
      }),
    [formDraft, pageDraft, previewLogoUrl, settings],
  );

  const handleFormDraftChange = useCallback(
    (nextDraft: ServicePreviewDraft) => {
      setFormDraft(nextDraft);
    },
    [],
  );
  const handlePageDraftChange = useCallback(
    (nextDraft: ServicePagePreviewDraft) => {
      setPageDraft(nextDraft);
    },
    [],
  );

  const handleOpenPreview = useCallback(() => {
    setIsPreviewOpen(true);
  }, []);

  return {
    formDraft,
    formServerSignature,
    handleFormDraftChange,
    handleOpenPreview,
    handlePageDraftChange,
    isPreviewOpen,
    pageDraft,
    pageServerSignature,
    previewSnapshot,
    setIsPreviewOpen,
  };
}

function createFormPreviewDraft(
  settings: ServiceEditorView,
): ServicePreviewDraft {
  return {
    businessType: settings.businessType,
    serviceName: settings.serviceName,
    serviceSlug: settings.serviceSlug,
    inquiryFormConfig: settings.inquiryFormConfig,
    inquiryPageConfig: settings.inquiryPageConfig,
  };
}

function createPagePreviewDraft(
  settings: ServiceEditorView,
): ServicePagePreviewDraft {
  return {
    businessType: settings.businessType,
    serviceName: settings.serviceName,
    serviceSlug: settings.serviceSlug,
    publicInquiryEnabled: settings.publicInquiryEnabled,
    inquiryPageConfig: settings.inquiryPageConfig,
  };
}

function createPreviewSnapshot({
  formDraft,
  pageDraft,
  previewLogoUrl,
  settings,
}: {
  formDraft: ServicePreviewDraft;
  pageDraft: ServicePagePreviewDraft;
  previewLogoUrl: string | null;
  settings: ServiceEditorView;
}): PublicInquiryBusiness {
  const previewInquiryPageConfig = pageDraft.inquiryPageConfig;
  const previewInquiryFormConfig = {
    ...formDraft.inquiryFormConfig,
    businessType: pageDraft.businessType,
  };

  return createPublicInquiryPreviewBusiness({
    id: settings.id,
    name: settings.name,
    slug: settings.slug,
    plan: settings.plan,
    businessType: pageDraft.businessType,
    shortDescription: settings.shortDescription,
    logoUrl: previewLogoUrl,
    form: {
      id: settings.serviceId,
      name: pageDraft.serviceName,
      slug: pageDraft.serviceSlug,
      businessType: pageDraft.businessType,
      isDefault: settings.isDefault,
      publicInquiryEnabled: pageDraft.publicInquiryEnabled,
    },
    inquiryFormConfig: previewInquiryFormConfig,
    inquiryPageConfig: previewInquiryPageConfig,
  });
}


