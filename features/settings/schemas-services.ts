/** Agent settings and service-form schemas. */
import { z } from "zod";

import { businessTypes } from "@/features/inquiries/business-types";
import { inquiryFormConfigSchema } from "@/features/inquiries/form-config";
import {
  inquiryPageCardSchema,
  inquiryPageImageUrlSchema,
  inquiryPageMobileLayoutSchema,
  inquiryPageShowcaseImageFrames,
  inquiryPageShowcaseImageSizes,
  inquiryPageTemplateSchema,
  maxInquiryPageCards,
} from "@/features/inquiries/page-config";
import { businessInstructionsMaxLength } from "@/lib/ai/business-instructions";
import {
  normalizePublicSlugInput,
  publicSlugMaxLength,
  publicSlugRegex,
} from "@/lib/slugs";
import {
  formBoolean,
  formNumber,
  jsonField,
  optionalEmail,
  optionalExternalUrl,
  optionalText,
} from "./schemas-shared";
export const businessAgentSettingsSchema = z.object({
  agentEnabled: formBoolean().default(false),
  tone: z.enum(["friendly", "professional", "casual"]).default("friendly"),
  agentInstructions: optionalText(businessInstructionsMaxLength),
});

export type BusinessAgentSettingsInput = z.infer<
  typeof businessAgentSettingsSchema
>;

export const servicePageSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter a service name.")
    .max(80, "Use 80 characters or fewer."),
  slug: z
    .string()
    .trim()
    .min(2, "Use at least 2 characters.")
    .max(publicSlugMaxLength, `Use ${publicSlugMaxLength} characters or fewer.`)
    .transform(normalizePublicSlugInput)
    .refine(
      (value) => publicSlugRegex.test(value),
      "Use lowercase letters, numbers, and hyphens only.",
    )
    .refine(
      (value) =>
        !value.startsWith("-") &&
        !value.endsWith("-") &&
        !/^-+$/.test(value),
      "Start and end with a letter or number.",
    ),
  businessType: z.enum(businessTypes),
  publicInquiryEnabled: formBoolean(),
  template: inquiryPageTemplateSchema,
  mobileLayout: inquiryPageMobileLayoutSchema,
  showSupportingCards: formBoolean(),
  showShowcaseImage: formBoolean(),
  showBusinessContact: formBoolean(),
  eyebrow: optionalText(48),
  headline: z
    .string()
    .trim()
    .min(1, "Enter a headline.")
    .max(120, "Use 120 characters or fewer."),
  description: optionalText(280),
  brandTagline: optionalText(120),
  formTitle: z
    .string()
    .trim()
    .min(1, "Enter a form title.")
    .max(80, "Use 80 characters or fewer."),
  formDescription: optionalText(200),
  thankYouMessage: optionalText(280),
  businessContactPhone: optionalText(40),
  businessContactEmail: optionalEmail(),
  businessFacebookUrl: optionalExternalUrl(),
  businessInstagramUrl: optionalExternalUrl(),
  businessTwitterXUrl: optionalExternalUrl(),
  businessLinkedinUrl: optionalExternalUrl(),
  showcaseImageUrl: inquiryPageImageUrlSchema,
  showcaseImageFrame: z.enum(inquiryPageShowcaseImageFrames),
  showcaseImageSize: z.enum(inquiryPageShowcaseImageSizes),
  showcaseImageCropX: formNumber({
    invalidMessage: "Save the page again after cropping the image.",
    min: -4,
    max: 4,
  }),
  showcaseImageCropY: formNumber({
    invalidMessage: "Save the page again after cropping the image.",
    min: -4,
    max: 4,
  }),
  showcaseImageCropZoom: formNumber({
    invalidMessage: "Save the page again after cropping the image.",
    min: 1,
    max: 4,
  }),
  cards: jsonField(
    z
      .array(inquiryPageCardSchema)
      .max(
        maxInquiryPageCards,
        `Use ${maxInquiryPageCards} supporting cards or fewer.`,
      ),
    [],
  ),
});

export type ServicePageSettingsInput = z.infer<
  typeof servicePageSettingsSchema
>;

export const serviceSettingsSchema = z.object({
  businessType: z.enum(businessTypes),
  inquiryFormConfig: jsonField(inquiryFormConfigSchema, Symbol.for("invalid-json-field")),
});

export type ServiceSettingsInput = z.infer<
  typeof serviceSettingsSchema
>;

export const servicePresetSchema = z.object({
  businessType: z.enum(businessTypes),
});

export type ServicePresetInput = z.infer<
  typeof servicePresetSchema
>;

export const serviceCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter a service name.")
    .max(80, "Use 80 characters or fewer."),
});

export type ServiceCreateInput = z.infer<
  typeof serviceCreateSchema
>;

export const serviceTargetSchema = z.object({
  targetServiceId: z
    .string()
    .trim()
    .min(1, "Target form id is required.")
    .max(128, "Target form id is too long."),
});

