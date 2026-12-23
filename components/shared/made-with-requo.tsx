"use client";

import Link from "next/link";

import { useBrand } from "@/components/providers/brand-provider";
import { BrandLogoIcon } from "@/components/shared/brand-mark";
import { cn } from "@/lib/utils";

export function MadeWithRequo({ className }: { className?: string }) {
  const { logoMode, logoUrl, productName } = useBrand();
  const showImage = logoMode === "image" && Boolean(logoUrl);
  const showGlyph = logoMode === "glyph";

  return (
    <Link
      href="/"
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "fixed bottom-6 right-6 z-50 flex items-center justify-center gap-2.5 rounded-full border border-border/70 bg-card/90 px-4 py-2 shadow-sm backdrop-blur-md transition-shadow hover:bg-card/100 hover:shadow-md",
        className,
      )}
    >
      {showImage || showGlyph ? (
        <span className="flex size-6 shrink-0 items-center justify-center">
          {showImage && logoUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={logoUrl}
              alt=""
              className="size-5 object-contain opacity-90"
            />
          ) : (
            <BrandLogoIcon className="size-5 text-primary opacity-90" />
          )}
        </span>
      ) : null}
      <span className="text-sm font-semibold tracking-tight text-foreground">
        Made with {productName}
      </span>
    </Link>
  );
}
