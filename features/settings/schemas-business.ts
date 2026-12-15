/** Business settings schemas: general, notifications, and quote defaults. */
import { z } from "zod";

import { isAcceptedFileType } from "@/lib/files";
import {
  publicSlugMaxLength,
  publicSlugRegex,
} from "@/lib/slugs";
import {
  businessLogoAllowedExtensions,
  normalizeBusinessSlug,
  businessLogoAllowedMimeTypes,
  businessLogoMaxSize,
} from "@/features/settings/utils";
import {
  formBoolean,
  optionalCountryCode,
  optionalEmail,
  optionalExternalUrl,
  optionalText,
  supportedCurrencyCode,
} from "./schemas-shared";
const businessLogoSchema = z.preprocess(
  (value) => {
    if (!(value instanceof File)) {
      return undefined;
    }

    if (value.size === 0 || value.name.trim() === "") {
      return undefined;
    }

    return value;
  },
  z
    .instanceof(File)
    .refine(
      (file) => file.size <= businessLogoMaxSize,
      "Upload a logo that is 2 MB or smaller.",
    )
    .refine(
      (file) =>
        isAcceptedFileType(file, {
          allowedExtensions: businessLogoAllowedExtensions,
          allowedMimeTypes: businessLogoAllowedMimeTypes,
        }),
      "Upload a JPG, PNG, or WEBP logo.",
    )
    .optional(),
);

export const businessGeneralSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter a business name.")
    .max(120, "Use 120 characters or fewer."),
  slug: z
    .string()
    .trim()
    .min(2, "Use at least 2 characters.")
    .max(publicSlugMaxLength, `Use ${publicSlugMaxLength} characters or fewer.`)
    .transform(normalizeBusinessSlug)
    .refine(
      (value) => publicSlugRegex.test(value),
      "Use lowercase letters, numbers, and hyphens only.",
  ),
  countryCode: optionalCountryCode(),
  shortDescription: optionalText(280),
  contactEmail: optionalEmail(),
  website: optionalExternalUrl(),
  defaultCurrency: supportedCurrencyCode(),
  defaultEmailSignature: optionalText(1200),
  logo: businessLogoSchema,
  removeLogo: formBoolean().default(false),
});

export const businessNotificationSettingsSchema = z.object({
  notifyInAppOnNewInquiry: z.boolean(),
  notifyInAppOnQuoteSent: z.boolean(),
  notifyInAppOnQuoteResponse: z.boolean(),
  notifyInAppOnMemberInviteResponse: z.boolean(),
  notifyPushOnNewInquiry: z.boolean(),
  notifyPushOnQuoteSent: z.boolean(),
  notifyPushOnQuoteResponse: z.boolean(),
  notifyPushOnMemberInviteResponse: z.boolean(),
  notifyInAppOnFollowUpReminder: z.boolean(),
  notifyInAppOnQuoteExpiring: z.boolean(),
});

export type BusinessGeneralSettingsInput = z.infer<
  typeof businessGeneralSettingsSchema
>;

export type BusinessNotificationSettingsInput = z.infer<
  typeof businessNotificationSettingsSchema
>;

export const businessQuoteSettingsSchema = z.object({
  defaultQuoteNotes: optionalText(1600),
  defaultQuoteTerms: optionalText(4000),
  defaultQuoteValidityDays: z.preprocess(
    (value) => {
      if (typeof value === "number") {
        return value;
      }

      if (typeof value !== "string") {
        return value;
      }

      const normalized = value.trim();

      if (!normalized) {
        return Number.NaN;
      }

      return Number(normalized);
    },
    z
      .number()
      .int("Enter a whole number of days.")
      .min(1, "Use at least 1 day.")
      .max(365, "Use 365 days or fewer."),
  ),
  sendInquiryAckEmail: formBoolean().default(true),
  autoDraftQuoteOnQualify: formBoolean().default(true),
  autoArchiveStaleInquiries: formBoolean().default(true),
  autoArchiveStaleInquiryDays: z.preprocess(
    (value) => {
      if (typeof value === "number") {
        return value;
      }

      if (typeof value !== "string") {
        return value;
      }

      const normalized = value.trim();

      if (!normalized) {
        return Number.NaN;
      }

      return Number(normalized);
    },
    z
      .number()
      .int("Enter a whole number of days.")
      .min(1, "Use at least 1 day.")
      .max(365, "Use 365 days or fewer."),
  ),
  autoFollowUpOnQuoteViewed: formBoolean().default(true),
  quoteViewedFollowUpDelayDays: z.preprocess(
    (value) => {
      if (typeof value === "number") {
        return value;
      }

      if (typeof value !== "string") {
        return value;
      }

      const normalized = value.trim();

      if (!normalized) {
        return Number.NaN;
      }

      return Number(normalized);
    },
    z
      .number()
      .int("Enter a whole number of days.")
      .min(1, "Use at least 1 day.")
      .max(90, "Use 90 days or fewer."),
  ),
});

export type BusinessQuoteSettingsInput = z.infer<
  typeof businessQuoteSettingsSchema
>;
