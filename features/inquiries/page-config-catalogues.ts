/** Inquiry page template/layout/showcase catalogues and metadata. */
import { z } from "zod";

export const inquiryPageTemplates = [
  "split",
  "showcase",
  "no_supporting_cards",
] as const;
export const inquiryPageMobileLayouts = [
  "full",
  "compact",
] as const;
export const inquiryPageShowcaseImageFrames = [
  "wide",
  "landscape",
  "square",
  "portrait",
] as const;
export const inquiryPageShowcaseImageSizes = [
  "compact",
  "standard",
  "large",
] as const;
export const maxInquiryPageCards = 6;
export const maxInquiryPageCardTitleLength = 48;
export const maxInquiryPageCardDescriptionLength = 120;

export type InquiryPageTemplate = (typeof inquiryPageTemplates)[number];
export type InquiryPageMobileLayout =
  (typeof inquiryPageMobileLayouts)[number];
export type InquiryPageShowcaseImageFrame =
  (typeof inquiryPageShowcaseImageFrames)[number];
export type InquiryPageShowcaseImageSize =
  (typeof inquiryPageShowcaseImageSizes)[number];

function normalizeInquiryPageTemplateValue(value: unknown) {
  if (value === "stacked") {
    return "no_supporting_cards";
  }

  return value;
}

export const inquiryPageTemplateSchema = z.preprocess(
  normalizeInquiryPageTemplateValue,
  z.enum(inquiryPageTemplates),
);

function normalizeInquiryPageMobileLayoutValue(value: unknown) {
  if (value === "default") {
    return "full";
  }

  return value;
}

export const inquiryPageMobileLayoutSchema = z.preprocess(
  normalizeInquiryPageMobileLayoutValue,
  z.enum(inquiryPageMobileLayouts).default("full"),
);

export const inquiryPageTemplateMeta: Record<
  InquiryPageTemplate,
  {
    label: string;
    description: string;
  }
> = {
  split: {
    label: "Split",
    description: "Story and supporting cards on the left, form on the right.",
  },
  showcase: {
    label: "Showcase",
    description: "A branded lead surface with supporting details beside the form.",
  },
  no_supporting_cards: {
    label: "No supporting cards",
    description: "Show the intro and inquiry form only, with no supporting card row.",
  },
};

export const inquiryPageMobileLayoutMeta: Record<
  InquiryPageMobileLayout,
  {
    label: string;
    description: string;
  }
> = {
  full: {
    label: "Full",
    description: "Form first, intro and supporting content below.",
  },
  compact: {
    label: "Form only",
    description: "Show just the form on mobile.",
  },
};

export const inquiryPageShowcaseImageFrameMeta: Record<
  InquiryPageShowcaseImageFrame,
  {
    label: string;
    description: string;
  }
> = {
  wide: {
    label: "Wide",
    description: "16:9",
  },
  landscape: {
    label: "Landscape",
    description: "4:3",
  },
  square: {
    label: "Square",
    description: "1:1",
  },
  portrait: {
    label: "Portrait",
    description: "4:5",
  },
};

export const inquiryPageShowcaseImageSizeMeta: Record<
  InquiryPageShowcaseImageSize,
  {
    label: string;
    description: string;
  }
> = {
  compact: {
    label: "Compact",
    description: "Smaller block",
  },
  standard: {
    label: "Standard",
    description: "Balanced size",
  },
  large: {
    label: "Large",
    description: "Full width",
  },
};

export const inquiryPageCardIconKeys = [
  "details",
  "upload",
  "owner",
  "schedule",
  "measurements",
  "package",
  "sparkles",
  "contact",
] as const;

export type InquiryPageCardIcon = (typeof inquiryPageCardIconKeys)[number];

export const inquiryPageCardSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, "Card id is required.")
    .max(120, "Card id is too long."),
  title: z
    .string()
    .trim()
    .min(1, "Card title is required.")
    .max(
      maxInquiryPageCardTitleLength,
      `Card title must be ${maxInquiryPageCardTitleLength} characters or fewer.`,
    ),
  description: z
    .string()
    .trim()
    .min(1, "Card description is required.")
    .max(
      maxInquiryPageCardDescriptionLength,
      `Card description must be ${maxInquiryPageCardDescriptionLength} characters or fewer.`,
    ),
  icon: z.enum(inquiryPageCardIconKeys),
});

export type InquiryPageCard = z.infer<typeof inquiryPageCardSchema>;

