"use client";

import { useState } from "react";
import {
  useSearchParams,
} from "next/navigation";

import { DashboardSidebarStack } from "@/components/shared/dashboard-layout";
import { Tabs, TabsContent } from "@/components/ui/tabs";

import type {
  ServiceEditorView,
  ServiceActionState,
} from "@/features/settings/types";
import { ServiceDangerZone } from "@/features/settings/components/service-danger-zone";
import { ServiceForm } from "@/features/settings/components/service-form";
import { ServiceManageCard } from "@/features/settings/components/service-manage-card";
import { ServicePreviewOverlay } from "@/features/settings/components/service-preview-overlay";
import { ServicePageForm } from "@/features/settings/components/service-page-form";

import { useServiceEditorDrafts } from "./use-service-editor-drafts";
import {
  getEditorSectionValue,
  isEditorSection,
  ServiceEditorTabsHeader,
  type ServiceEditorSection,
} from "./service-editor-tabs-header";
import { ServiceEditorPublishingTab } from "./service-editor-publishing-tab";

type ServiceEditorTabsProps = {
  settings: ServiceEditorView;
  logoPreviewUrl: string | null;
  generalSettingsHref: string | null;
  settingsHref: string;
  previewHref: string;
  publicInquiryHref: string;
  inquiryListHref: string;
  quoteLibraryHref?: string;
  isPublicLive: boolean;
  /** Publishing is an owner-level action on the server. */
  canPublish?: boolean;

  applyPresetAction: (
    state: ServiceActionState,
    formData: FormData,
  ) => Promise<ServiceActionState>;
  saveFormAction: Parameters<typeof ServiceForm>[0]["saveAction"];
  updatePageAction: Parameters<typeof ServicePageForm>[0]["action"];

  duplicateAction: Parameters<typeof ServiceManageCard>[0]["duplicateAction"];
  setDefaultAction: Parameters<typeof ServiceManageCard>[0]["setDefaultAction"];
  togglePublicAction: Parameters<typeof ServiceManageCard>[0]["togglePublicAction"];

  archiveAction: Parameters<typeof ServiceDangerZone>[0]["archiveAction"];
  deleteAction: Parameters<typeof ServiceDangerZone>[0]["deleteAction"];
};

export function ServiceEditorTabs({
  settings,
  logoPreviewUrl,
  generalSettingsHref,
  settingsHref,
  previewHref,
  publicInquiryHref,
  inquiryListHref,
  quoteLibraryHref,
  isPublicLive,
  canPublish = true,
  applyPresetAction,
  saveFormAction,
  updatePageAction,
  duplicateAction,
  setDefaultAction,
  togglePublicAction,
  archiveAction,
  deleteAction,
}: ServiceEditorTabsProps) {
  const searchParams = useSearchParams();
  const activeSectionFromUrl = getEditorSectionValue(searchParams);
  const [activeSectionOverride, setActiveSectionOverride] =
    useState<ServiceEditorSection | null>(null);
  const activeSection = activeSectionOverride ?? activeSectionFromUrl;

  const {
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
  } = useServiceEditorDrafts(settings);

  function handleSectionChange(nextSection: ServiceEditorSection) {
    if (nextSection === activeSection) {
      return;
    }

    setActiveSectionOverride(nextSection);
  }

  function handleTabChange(nextSection: string) {
    if (isEditorSection(nextSection)) {
      handleSectionChange(nextSection);
    }
  }

  return (
    <Tabs
      className="flex flex-col gap-5"
      onValueChange={handleTabChange}
      value={activeSection}
    >
      <ServiceEditorTabsHeader
        activeSection={activeSection}
        isPublicLive={isPublicLive}
        onSectionChange={handleSectionChange}
        previewHref={previewHref}
        publicInquiryHref={publicInquiryHref}
      />

      <div className="min-w-0">
        <TabsContent
          className={activeSection === "fields" ? undefined : "hidden"}
          forceMount
          value="fields"
        >
          <DashboardSidebarStack>
            <div className="flex flex-col gap-5">
                <ServiceForm
                  key={`${settings.serviceId}-form-${formServerSignature}`}
                  draft={formDraft}
                  isActive={activeSection === "fields"}
                  onDraftChange={handleFormDraftChange}
                  onPreview={handleOpenPreview}
                  saveAction={saveFormAction}
                  settings={settings}
                />
            </div>
          </DashboardSidebarStack>
        </TabsContent>

        <TabsContent
          className={activeSection === "page" ? undefined : "hidden"}
          forceMount
          value="page"
        >
          <DashboardSidebarStack>
            <ServicePageForm
              key={`${settings.serviceId}-page-${pageServerSignature}`}
              action={updatePageAction}
              generalSettingsHref={generalSettingsHref}
              logoPreviewUrl={logoPreviewUrl}
              onDraftChange={handlePageDraftChange}
              onPreview={handleOpenPreview}
              settingsHref={settingsHref}
              settings={settings}
            />
          </DashboardSidebarStack>
        </TabsContent>

        <TabsContent
          className={activeSection === "publishing" ? undefined : "hidden"}
          forceMount
          value="publishing"
        >
          <ServiceEditorPublishingTab
            applyPresetAction={applyPresetAction}
            archiveAction={archiveAction}
            canPublish={canPublish}
            deleteAction={deleteAction}
            duplicateAction={duplicateAction}
            inquiryListHref={inquiryListHref}
            pageDraftBusinessType={pageDraft.businessType}
            quoteLibraryHref={quoteLibraryHref}
            setDefaultAction={setDefaultAction}
            settings={settings}
            togglePublicAction={togglePublicAction}
          />
        </TabsContent>
      </div>

      <ServicePreviewOverlay
        business={previewSnapshot}
        onOpenChange={setIsPreviewOpen}
        open={isPreviewOpen}
        openFormHref={isPublicLive ? publicInquiryHref : previewHref}
      />
    </Tabs>
  );
}
