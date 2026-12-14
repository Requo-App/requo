/** Inquiry page business-contact and showcase-image schemas. */
import { z } from "zod";

import {
  emptyToUndefined,
  optionalEmail,
  optionalExternalUrl,
  optionalText,
} from "./page-config-shared";
import {
  inquiryPageShowcaseImageFrames,
  inquiryPageShowcaseImageSizes,
} from "./page-config-catalogues";
export const inquiryPageBusinessContactSocialKeys = [
  "facebook",
  "instagram",
  "twitterX",
  "linkedin",
] as const;

export type InquiryPageBusinessContactSocialKey =
  (typeof inquiryPageBusinessContactSocialKeys)[number];

export const inquiryPageBusinessContactSocialMeta: Record<
  InquiryPageBusinessContactSocialKey,
  {
    label: string;
    placeholder: string;
  }
> = {
  facebook: {
    label: "Facebook",
    placeholder: "https://facebook.com/your-business",
  },
  instagram: {
    label: "Instagram",
    placeholder: "https://instagram.com/your-business",
  },
  twitterX: {
    label: "X (Twitter)",
    placeholder: "https://x.com/your-business",
  },
  linkedin: {
    label: "LinkedIn",
    placeholder: "https://linkedin.com/company/your-business",
  },
};

const inquiryPageBusinessContactSocialLinksSchema = z.object({
  facebook: optionalExternalUrl(),
  instagram: optionalExternalUrl(),
  twitterX: optionalExternalUrl(),
  linkedin: optionalExternalUrl(),
});

export const inquiryPageBusinessContactSchema = z.object({
  phone: optionalText(40),
  email: optionalEmail(),
  socialLinks: inquiryPageBusinessContactSocialLinksSchema.optional(),
});

export type InquiryPageBusinessContact = z.infer<
  typeof inquiryPageBusinessContactSchema
>;

export function isValidInquiryPageImageUrl(value: string) {
  if (value.startsWith("/")) {
    return true;
  }

  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export const inquiryPageImageUrlValueSchema = z
  .string()
  .trim()
  .max(2000, "Use 2000 characters or fewer.")
  .refine(isValidInquiryPageImageUrl, "Enter a valid image URL.");

export const inquiryPageImageUrlSchema = z.preprocess(
  emptyToUndefined,
  inquiryPageImageUrlValueSchema.optional(),
);

export const inquiryPageShowcaseImageCropSchema = z.object({
  x: z.number().min(-4).max(4),
  y: z.number().min(-4).max(4),
  zoom: z.number().min(1).max(4),
});

export type InquiryPageShowcaseImageCrop = z.infer<
  typeof inquiryPageShowcaseImageCropSchema
>;

export const inquiryPageShowcaseImageSchema = z.object({
  url: inquiryPageImageUrlValueSchema,
  frame: z.enum(inquiryPageShowcaseImageFrames),
  size: z.enum(inquiryPageShowcaseImageSizes),
  crop: inquiryPageShowcaseImageCropSchema.optional(),
});

