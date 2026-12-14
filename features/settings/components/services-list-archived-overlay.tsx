"use client";

/** Archived services overlay with per-service unarchive actions. */

import {
  ArchiveRestore,
  FileArchive,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
  ResponsiveOverlayTrigger,
} from "@/components/ui/responsive-overlay";

import type { Dispatch, SetStateAction } from "react";

import type { ServicesListProps } from "./services-list-shared";
export function ArchivedServicesOverlay({
  archivedServices,
  isArchiveDialogOpen,
  onArchiveDialogOpenChange,
  unarchiveServiceFormAction,
  isUnarchivePending,
}: {
  archivedServices: ServicesListProps["settings"]["services"];
  isArchiveDialogOpen: boolean;
  onArchiveDialogOpenChange: Dispatch<SetStateAction<boolean>>;
  unarchiveServiceFormAction: (formData: FormData) => void;
  isUnarchivePending: boolean;
}) {
  return (
              <ResponsiveOverlay
                open={isArchiveDialogOpen}
                onOpenChange={onArchiveDialogOpenChange}
              >
                <ResponsiveOverlayTrigger asChild>
                  <Button variant="outline" size="sm">
                    <FileArchive data-icon="inline-start" />
                    Archived ({archivedServices.length})
                  </Button>
                </ResponsiveOverlayTrigger>
                <ResponsiveOverlayContent className="sm:max-w-xl">
                  <ResponsiveOverlayHeader>
                    <ResponsiveOverlayTitle>
                      Archived services
                    </ResponsiveOverlayTitle>
                    <ResponsiveOverlayDescription>
                      These services are disabled and no longer accept new
                      submissions.
                    </ResponsiveOverlayDescription>
                  </ResponsiveOverlayHeader>
                  <ResponsiveOverlayBody className="gap-4">
                    {archivedServices.map((service) => (
                      <div
                        className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-muted/60 px-4 py-3"
                        key={service.id}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {service.name}
                          </p>
                          <p className="truncate font-mono text-xs text-muted-foreground">
                            {service.slug}
                          </p>
                        </div>
                        <form action={unarchiveServiceFormAction}>
                          <input
                            type="hidden"
                            name="targetServiceId"
                            value={service.id}
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isUnarchivePending}
                          >
                            <ArchiveRestore
                              data-icon="inline-start"
                              className="size-3.5"
                            />
                            Unarchive
                          </Button>
                        </form>
                      </div>
                    ))}
                  </ResponsiveOverlayBody>
                </ResponsiveOverlayContent>
              </ResponsiveOverlay>
  );
}
