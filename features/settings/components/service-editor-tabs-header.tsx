"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  FileText,
  FormInput,
  Link2,
  Settings2,
} from "lucide-react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import { toast } from "@/components/shared/notify";

import { Button } from "@/components/ui/button";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MobileTabsCombobox } from "@/components/shared/mobile-tabs-combobox";

export type ServiceEditorSection = "fields" | "page" | "publishing";

export const editorSections: Array<{
  id: ServiceEditorSection;
  label: string;
  icon: typeof FormInput;
}> = [
  {
    id: "page",
    label: "Service page",
    icon: FileText,
  },
  {
    id: "fields",
    label: "Form",
    icon: FormInput,
  },
  {
    id: "publishing",
    label: "Settings",
    icon: Settings2,
  },
];

export function isEditorSection(value: string | null): value is ServiceEditorSection {
  return value === "fields" || value === "page" || value === "publishing";
}

export function getEditorSectionValue(searchParams: ReadonlyURLSearchParams) {
  const section = searchParams.get("section");
  return isEditorSection(section) ? section : "page";
}

/** Editor tab bar: mobile combobox, desktop tabs, copy-link and open actions. */
export function ServiceEditorTabsHeader({
  activeSection,
  onSectionChange,
  isPublicLive,
  previewHref,
  publicInquiryHref,
}: {
  activeSection: ServiceEditorSection;
  onSectionChange: (section: ServiceEditorSection) => void;
  isPublicLive: boolean;
  previewHref: string;
  publicInquiryHref: string;
}) {
  return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Mobile: combobox dropdown */}
        <MobileTabsCombobox
          groups={[{ items: editorSections.map(s => ({ label: s.label, value: s.id, icon: s.icon })) }]}
          activeValue={activeSection}
          onValueChange={(val) => onSectionChange(val as ServiceEditorSection)}
        />

        {/* Desktop: horizontal tabs */}
        <TabsList className="hidden sm:inline-flex">
          {editorSections.map((section) => {
            const Icon = section.icon;

            return (
              <TabsTrigger
                data-tour={
                  section.id === "fields"
                    ? "form-builder"
                    : section.id === "page"
                      ? "public-page"
                      : "form-settings"
                }
                key={section.id}
                value={section.id}
              >
                <Icon className="size-4" />
                {section.label}
              </TabsTrigger>
            );
          })}
        </TabsList>

        <div className="flex w-full gap-2 sm:w-auto">
          <Button
            onClick={() => {
              const url = new URL(
                isPublicLive ? publicInquiryHref : previewHref,
                window.location.origin,
              ).toString();
              navigator.clipboard.writeText(url).then(
                () => toast.success("Link copied to clipboard."),
                () => toast.error("Failed to copy link."),
              );
            }}
            variant="outline"
            size="sm"
            className="flex-1 sm:flex-none"
            type="button"
          >
            <Link2 data-icon="inline-start" />
            Copy link
          </Button>
          <Button asChild variant="outline" size="sm" className="flex-1 sm:flex-none" type="button">
            <Link
              href={isPublicLive ? publicInquiryHref : previewHref}
              rel="noreferrer"
              target="_blank"
            >
              Open service
              <ArrowUpRight data-icon="inline-end" />
            </Link>
          </Button>
        </div>
      </div>
  );
}
