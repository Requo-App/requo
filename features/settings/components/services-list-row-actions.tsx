"use client";

/** Per-service row actions: share, edit, archive/restore, delete. */

import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  Link2,
  MoreHorizontal,
  PencilLine,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getBusinessServicePath } from "@/features/businesses/routes";
import { getBusinessPublicInquiryUrl } from "@/features/settings/utils";

import { ServiceShareDialog } from "./services-list-share-dialog";
import type { ServicesListProps } from "./services-list-shared";
type ServiceRowActionsProps = {
  settingsSlug: string;
  businessName: string;
  service: ServicesListProps["settings"]["services"][number];
};

export function ServiceRowActions({
  settingsSlug,
  businessName,
  service,
}: ServiceRowActionsProps) {
  const [isShareOpen, setIsShareOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-8">
            <MoreHorizontal className="size-4" />
            <span className="sr-only">Actions</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <Link
              href={getBusinessServicePath(
                settingsSlug,
                service.slug,
              )}
            >
              <PencilLine className="mr-2 size-4" />
              Edit
            </Link>
          </DropdownMenuItem>
          {service.publicInquiryEnabled && (
            <>
              <DropdownMenuItem asChild>
                <Link
                  href={
                    service.isDefault
                      ? getBusinessPublicInquiryUrl(settingsSlug)
                      : getBusinessPublicInquiryUrl(settingsSlug, service.slug)
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  <ArrowUpRight className="mr-2 size-4" />
                  Open public page
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setIsShareOpen(true)}>
                <Link2 className="mr-2 size-4" />
                Share
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {service.publicInquiryEnabled && (
        <ServiceShareDialog
          settingsSlug={settingsSlug}
          businessName={businessName}
          serviceSlug={service.slug}
          serviceName={service.name}
          isDefault={service.isDefault}
          open={isShareOpen}
          onOpenChange={setIsShareOpen}
        />
      )}
    </>
  );
}
