"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { ServiceEditorView } from "@/features/settings/types";
import { ServiceDangerZone } from "@/features/settings/components/service-danger-zone";
import { ServiceManageCard } from "@/features/settings/components/service-manage-card";

/** Publishing/settings tab: submissions, catalog link, manage card, danger zone. */
export function ServiceEditorPublishingTab({
  settings,
  pageDraftBusinessType,
  canPublish,
  quoteLibraryHref,
  applyPresetAction,
  duplicateAction,
  setDefaultAction,
  togglePublicAction,
  archiveAction,
  deleteAction,
  inquiryListHref,
}: {
  settings: ServiceEditorView;
  pageDraftBusinessType: ServiceEditorView["businessType"];
  canPublish: boolean;
  quoteLibraryHref?: string;
  applyPresetAction: Parameters<typeof ServiceManageCard>[0]["applyPresetAction"];
  duplicateAction: Parameters<typeof ServiceManageCard>[0]["duplicateAction"];
  setDefaultAction: Parameters<typeof ServiceManageCard>[0]["setDefaultAction"];
  togglePublicAction: Parameters<typeof ServiceManageCard>[0]["togglePublicAction"];
  archiveAction: Parameters<typeof ServiceDangerZone>[0]["archiveAction"];
  deleteAction: Parameters<typeof ServiceDangerZone>[0]["deleteAction"];
  inquiryListHref: string;
}) {
  return (
          <section className="flex flex-col gap-4">
            <div>
              <h2 className="font-heading text-base font-semibold tracking-tight text-foreground">
                Settings
              </h2>
              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                Visibility, defaults, and lifecycle for this service.
              </p>
            </div>

            {settings.submittedInquiryCount > 0 ? (
              <div className="soft-panel flex items-center gap-4 shadow-none">
                <div className="min-w-0">
                  <p className="meta-label">Submissions</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
                    {settings.submittedInquiryCount.toLocaleString()}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Total inquiries received through this service
                  </p>
                </div>
              </div>
            ) : null}

            {quoteLibraryHref ? (
              <div className="surface-card flex items-center justify-between gap-4 p-4 sm:p-5">
                <div className="min-w-0 space-y-1">
                  <p className="font-heading text-sm font-semibold text-foreground">
                    Pricing & Packages
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Configure reusable packages and line items in your quote library to quote this service faster.
                  </p>
                </div>
                <Button asChild size="sm" variant="outline" className="shrink-0">
                  <Link href={quoteLibraryHref}>
                    Open quote library
                    <ArrowUpRight className="size-3.5" />
                  </Link>
                </Button>
              </div>
            ) : null}

            <div className="flex flex-col gap-5">
              <ServiceManageCard
                applyPresetAction={applyPresetAction}
                businessType={pageDraftBusinessType}
                canPublish={canPublish}
                duplicateAction={duplicateAction}
                serviceId={settings.serviceId}
                isDefault={settings.isDefault}
                isPublicInquiryEnabled={settings.publicInquiryEnabled}
                setDefaultAction={setDefaultAction}
                togglePublicAction={togglePublicAction}
              />
              <ServiceDangerZone
                activeFormCount={settings.activeFormCount}
                archiveAction={archiveAction}
                deleteAction={deleteAction}
                serviceId={settings.serviceId}
                inquiryListHref={inquiryListHref}
                isDefault={settings.isDefault}
                submittedInquiryCount={settings.submittedInquiryCount}
              />
            </div>
          </section>
  );
}
