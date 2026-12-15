import Image from "next/image";

import type { PublicInquiryBusiness } from "@/features/inquiries/types";
import { cn } from "@/lib/utils";

export function BusinessInquiryBrand({ business }: { business: PublicInquiryBusiness }) {
  const brandTagline = getResolvedBrandTagline(business);

  return (
    <div className="flex min-w-0 items-center gap-3 sm:gap-4">
      <BusinessBrandBadge business={business} size="md" />
      <div className="min-w-0">
        <p className="truncate font-heading text-base font-semibold tracking-tight text-foreground sm:text-lg">
          {business.name}
        </p>
        {brandTagline ? (
          <p className="mt-0.5 truncate text-xs leading-5 text-muted-foreground sm:mt-1 sm:text-sm sm:leading-normal">
            {brandTagline}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function BusinessInquirySpotlight({
  business,
}: {
  business: PublicInquiryBusiness;
}) {
  const brandTagline = getResolvedBrandTagline(business);

  return (
    <div data-padding="none" className="soft-panel flex h-full flex-col justify-between gap-5 bg-secondary/70 p-6 shadow-none">
      <BusinessBrandBadge business={business} size="lg" />
      <div className="space-y-2">
        <p className="meta-label">Business</p>
        <p className="font-heading text-2xl font-semibold tracking-tight text-foreground">
          {business.name}
        </p>
        {brandTagline ? (
          <p className="text-sm leading-normal sm:leading-7 text-muted-foreground">{brandTagline}</p>
        ) : null}
      </div>
    </div>
  );
}

function BusinessBrandBadge({
  business,
  size,
}: {
  business: PublicInquiryBusiness;
  size: "md" | "lg";
}) {
  const sizeClassName = size === "lg" ? "size-20 rounded-2xl" : "size-14 rounded-2xl";
  const imageSize = size === "lg" ? 80 : 56;

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden border border-border/70 bg-card shadow-[inset_0_1px_0_var(--surface-highlight)]",
        sizeClassName,
      )}
    >
      {business.logoUrl ? (
        <Image
          src={business.logoUrl}
          alt={`${business.name} logo`}
          width={imageSize}
          height={imageSize}
          className="h-full w-full object-cover"
          unoptimized
        />
      ) : (
        <span className="text-sm font-semibold uppercase tracking-[0.18em] text-foreground">
          {getBusinessInitials(business.name)}
        </span>
      )}
    </div>
  );
}

function getResolvedBrandTagline(business: PublicInquiryBusiness) {
  return (
    business.inquiryPageConfig.brandTagline?.trim() ||
    business.shortDescription?.trim() ||
    undefined
  );
}

function getBusinessInitials(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((segment) => segment[0]?.toUpperCase())
    .join("");
}
