import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PublicInquiryForm } from "@/features/inquiries/components/public-inquiry-form";
import { InquiryShowcaseImageSurface } from "@/features/inquiries/components/inquiry-showcase-image-surface";
import { inquiryPageCardIconMeta } from "@/features/inquiries/components/inquiry-page-card-icon-meta";
import type {
  PublicInquiryFormState,
  PublicInquiryBusiness,
} from "@/features/inquiries/types";
import { cn } from "@/lib/utils";

export function InquiryIntro({
  business,
  align = "start",
  variant = "hero",
}: {
  business: PublicInquiryBusiness;
  align?: "start" | "center";
  variant?: "hero" | "compact";
}) {
  const config = business.inquiryPageConfig;
  const eyebrow =
    config.eyebrow?.trim() === "Service inquiry" ? undefined : config.eyebrow;
  const isCompact = variant === "compact";

  return (
    <div
      className={cn(
        "flex flex-col",
        isCompact ? "gap-2" : "gap-4",
        align === "center" && "items-center text-center",
      )}
    >
      {!isCompact && eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
      <div className={cn("flex flex-col", isCompact ? "gap-2" : "gap-4")}>
        <h1
          className={cn(
            "max-w-3xl font-heading font-semibold leading-tight tracking-tight text-balance text-foreground",
            isCompact
              ? "text-lg sm:text-xl"
              : "text-3xl sm:text-5xl",
          )}
        >
          {config.headline}
        </h1>
        {config.description ? (
          <p
            className={cn(
              "max-w-2xl text-muted-foreground",
              isCompact
                ? "text-sm leading-6"
                : "text-sm leading-6 sm:text-lg sm:leading-8",
            )}
          >
            {config.description}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function InquirySupportCards({
  cards,
}: {
  cards: PublicInquiryBusiness["inquiryPageConfig"]["cards"];
}) {
  if (!cards.length) {
    return null;
  }

  const gridClassName = cn(
    "grid w-full items-stretch gap-3 sm:gap-5",
  );

  return (
    <div className={gridClassName}>
      {cards.map((card) => {
        const Icon = inquiryPageCardIconMeta[card.icon].icon;

        return (
          <Card
            key={card.id}
            size="sm"
            className="w-full"
          >
            <CardHeader className="px-3.5 py-3 sm:px-5 sm:py-4">
              <div className="flex items-center gap-3 sm:gap-3.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent/85 text-accent-foreground shadow-[inset_0_1px_0_var(--surface-highlight)] sm:size-9 sm:rounded-xl">
                  <Icon className="size-3.5 sm:size-4" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-center">
                  <CardTitle className="text-sm sm:text-[1.02rem] [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] overflow-hidden">
                    {card.title}
                  </CardTitle>
                  <p className="mt-0.5 text-xs leading-5 text-muted-foreground sm:mt-1 sm:text-sm sm:leading-6 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] overflow-hidden">
                    {card.description}
                  </p>
                </div>
              </div>
            </CardHeader>
          </Card>
        );
      })}
    </div>
  );
}

export function InquiryShowcaseImage({
  business,
}: {
  business: PublicInquiryBusiness;
}) {
  if (!business.inquiryPageConfig.showShowcaseImage) {
    return null;
  }

  const showcaseImage = business.inquiryPageConfig.showcaseImage;

  if (!showcaseImage?.url) {
    return null;
  }

  return (
    <div className="flex w-full justify-center">
      <InquiryShowcaseImageSurface
        alt={`Showcase image for ${business.name}`}
        className={getShowcaseImageSizeClass(showcaseImage.size)}
        crop={showcaseImage.crop}
        frame={showcaseImage.frame}
        url={showcaseImage.url}
      />
    </div>
  );
}

export function InquiryFormCard({
  business,
  action,
  title,
  description,
  className,
  previewMode,
}: {
  business: PublicInquiryBusiness;
  action: (
    state: PublicInquiryFormState,
    formData: FormData,
  ) => Promise<PublicInquiryFormState>;
  title: string;
  description?: string;
  className?: string;
  previewMode?: boolean;
}) {
  return (
    <Card className={cn("gap-0 border-border/75 bg-card/96", className)}>
      <CardHeader className="gap-2 pb-5">
        <CardTitle className="text-xl sm:text-2xl">{title}</CardTitle>
        {description ? (
          <p className="text-sm leading-6 text-muted-foreground">{description}</p>
        ) : null}
      </CardHeader>
      <CardContent className="pt-0">
        <PublicInquiryForm
          business={business}
          action={action}
          previewMode={previewMode}
        />
      </CardContent>
    </Card>
  );
}

function getShowcaseImageSizeClass(
  size: NonNullable<PublicInquiryBusiness["inquiryPageConfig"]["showcaseImage"]>["size"],
) {
  switch (size) {
    case "compact":
      return "w-full max-w-md";
    case "large":
      return "w-full max-w-5xl";
    case "standard":
    default:
      return "w-full max-w-3xl";
  }
}
