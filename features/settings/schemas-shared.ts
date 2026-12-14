/** Shared zod field builders for settings schemas. */
import { z } from "zod";

import {
  isSupportedBusinessCountryCode,
  isSupportedBusinessCurrencyCode,
  normalizeBusinessCountryCode,
  normalizeBusinessCurrencyCode,
} from "@/features/businesses/locale";

export function emptyToUndefined(value: unknown) {
  if (value == null) {
    return undefined;
  }

  if (typeof value === "string" && value.trim() === "") {
    return undefined;
  }

  return value;
}

export function optionalText(maxLength: number) {
  return z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .max(maxLength, `Use ${maxLength} characters or fewer.`)
      .optional(),
  );
}

export function optionalCountryCode() {
  return z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .transform(normalizeBusinessCountryCode)
      .refine(
        isSupportedBusinessCountryCode,
        "Choose a valid country.",
      )
      .optional(),
  );
}

export function supportedCurrencyCode(defaultValue = "USD") {
  return z
    .string()
    .trim()
    .transform(normalizeBusinessCurrencyCode)
    .refine(
      isSupportedBusinessCurrencyCode,
      "Choose a supported currency.",
    )
    .default(defaultValue);
}

export function optionalEmail(maxLength = 320) {
  return z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .max(maxLength, `Email must be ${maxLength} characters or fewer.`)
      .email("Enter a valid email address.")
      .optional(),
  );
}

export function optionalExternalUrl(maxLength = 2000) {
  return z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .max(maxLength, `Use ${maxLength} characters or fewer.`)
      .refine((value) => {
        try {
          const parsed = new URL(value);
          return parsed.protocol === "http:" || parsed.protocol === "https:";
        } catch {
          return false;
        }
      }, "Enter a valid URL.")
      .optional(),
  );
}

export function formBoolean() {
  return z.preprocess(
    (value) => value === true || value === "true" || value === "on",
    z.boolean(),
  );
}

export function formNumber({
  invalidMessage,
  max,
  min,
}: {
  invalidMessage: string;
  max: number;
  min: number;
}) {
  return z.preprocess(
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
      .number({
        error: invalidMessage,
      })
      .finite(invalidMessage)
      .min(min)
      .max(max),
  );
}

export function jsonField<T extends z.ZodTypeAny>(schema: T, emptyFallback: unknown) {
  return z.preprocess((value) => {
    if (typeof value !== "string") {
      return emptyFallback;
    }

    const trimmedValue = value.trim();

    if (!trimmedValue) {
      return emptyFallback;
    }

    try {
      return JSON.parse(trimmedValue);
    } catch {
      return Symbol.for("invalid-json-field");
    }
  }, schema);
}

