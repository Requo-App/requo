/** Quote editor schema: AI draft sub-schemas, line items, discount/tax, totals validation. */
import { z } from "zod";

import {
  calculateQuoteDiscountAndTax,
  parseQuoteMoneyAmountToCents,
  parseQuoteMoneyPercentage,
} from "@/features/quotes/utils";
import {
  coercePositiveInteger,
  emptyToUndefined,
  isValidDateInput,
  optionalText,
} from "@/lib/zod-helpers";
import { currencyStringToCents } from "./schemas-shared";
const aiQuoteProductStatusValues = [
  "verified",
  "suggested",
  "unpriced",
  "owner_set",
] as const;

const aiQuoteReadinessValues = [
  "ready",
  "needs_confirmation",
  "scope_only",
] as const;

/**
 * AI review metadata attached by the quote editor to a line item. The server
 * only trusts `pricingSource === "owner_brief"` (owner override); everything
 * else is informational and never used for send authorization.
 */
const quoteFormAiReviewSchema = z
  .object({
    name: z.string().trim().max(120).optional(),
    pricingSource: z
      .enum([
        "pricing_library_block",
        "pricing_library_package",
        "past_quote",
        "business_memory",
        "owner_brief",
        "none",
      ])
      .optional(),
    pricingSourceLabel: z.string().trim().max(200).nullable().optional(),
    confidence: z.enum(["high", "medium", "low"]).optional(),
    reviewStatus: z
      .enum(["matched", "calculated", "needs_review", "no_pricing_found"])
      .optional(),
    reason: z.string().trim().max(600).optional(),
  })
  .optional();

/**
 * Grounded pricing evidence behind a generated line item. Set by server-side
 * hydration/verification, carried through the editor so saves persist it.
 */
const quoteFormAiEvidenceSchema = z
  .object({
    entryId: z.string().trim().max(128).nullable().optional(),
    itemId: z.string().trim().max(128).nullable().optional(),
    sourceLabel: z.string().trim().max(200).nullable().optional(),
    matchType: z.enum(["exact", "suggested", "none"]).optional(),
    reason: z.string().trim().max(600).optional(),
  })
  .optional();

const quoteFormLineItemSchema = z.object({
  id: z.string().trim().min(1).max(128),
  description: z
    .string()
    .trim()
    .min(1, "Enter a line item description.")
    .max(400, "Line item descriptions must be 400 characters or fewer."),
  quantity: coercePositiveInteger("Quantity"),
  unitPriceInCents: z.preprocess(
    currencyStringToCents,
    z
      .number({ error: "Enter a valid unit price." })
      .int("Unit price must be a whole number of cents.")
      .min(0, "Unit price cannot be negative.")
      .max(100_000_000, "Unit price is too large."),
  ),
  aiReview: quoteFormAiReviewSchema,
  aiProductStatus: z.enum(aiQuoteProductStatusValues).optional(),
  aiProductLibraryEntryId: z.string().trim().max(128).optional(),
  aiProductLibraryItemId: z.string().trim().max(128).optional(),
  aiEvidence: quoteFormAiEvidenceSchema,
});

const quoteItemsFieldSchema = z.preprocess((value) => {
  if (typeof value !== "string") {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}, z.array(quoteFormLineItemSchema).min(1, "Add at least one line item.").max(50, "Quotes can include up to 50 line items."));

const quoteMissingInfoItemSchema = z.object({
  label: z.string().trim().min(1).max(120),
  question: z.string().trim().max(400),
  critical: z.boolean().optional(),
});

const quoteAiMissingInfoFieldSchema = z.preprocess((value) => {
  if (typeof value !== "string") {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}, z.array(quoteMissingInfoItemSchema).max(50).optional());

export const quoteEditorSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "Enter a quote title.")
      .max(160, "Quote titles must be 160 characters or fewer."),
    customerName: z
      .string()
      .trim()
      .min(2, "Enter the customer name.")
      .max(120, "Customer name must be 120 characters or fewer."),
    customerEmail: z
      .string()
      .trim()
      .email("Enter a valid customer email.")
      .nullable()
      .optional()
      .or(z.literal("")),
    customerContactMethod: z
      .string()
      .trim()
      .min(1, "Select a preferred contact method.")
      .max(40, "Contact method must be 40 characters or fewer."),
    customerContactHandle: z
      .string()
      .trim()
      .min(1, "Enter the contact handle.")
      .max(200, "Contact handle must be 200 characters or fewer."),
    notes: optionalText(4000, "Text must be 4000 characters or fewer."),
    terms: optionalText(4000, "Text must be 4000 characters or fewer."),
    validUntil: z
      .string()
      .trim()
      .refine(isValidDateInput, "Enter a valid validity date."),
    /**
     * The owner's raw discount/tax intent. When present the server derives
     * `discountInCents`/`taxInCents` from the submitted line items, so the
     * browser never dictates the persisted amounts.
     */
    discountValue: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .max(40, "Discount is too large.")
        .optional(),
    ),
    discountType: z.preprocess(
      emptyToUndefined,
      z.enum(["amount", "percentage"]).optional(),
    ),
    taxValue: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .max(40, "Tax is too large.")
        .optional(),
    ),
    taxType: z.preprocess(
      emptyToUndefined,
      z.enum(["amount", "percentage"]).optional(),
    ),
    discountInCents: z.preprocess(
      (value) => {
        const normalized = emptyToUndefined(value);

        if (normalized === undefined) {
          return 0;
        }

        return currencyStringToCents(normalized);
      },
      z
        .number({ error: "Enter a valid discount amount." })
        .int("Discount must be a whole number of cents.")
        .min(0, "Discount cannot be negative.")
        .max(100_000_000, "Discount is too large."),
    ),
    taxInCents: z.preprocess(
      (value) => {
        const normalized = emptyToUndefined(value);

        if (normalized === undefined) {
          return 0;
        }

        return currencyStringToCents(normalized);
      },
      z
        .number({ error: "Enter a valid tax amount." })
        .int("Tax must be a whole number of cents.")
        .min(0, "Tax cannot be negative.")
        .max(100_000_000, "Tax is too large."),
    ),
    taxLabel: z.preprocess(
      emptyToUndefined,
      z.string().trim().max(40, "Tax label must be 40 characters or fewer.").optional(),
    ),
    items: quoteItemsFieldSchema,
    aiReadiness: z.enum(aiQuoteReadinessValues).optional(),
    aiGenerationId: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .max(64)
        .regex(
          /^qgen_[a-f0-9]{32}$/,
          "The generation reference is not a valid draft reference.",
        )
        .optional(),
    ),
    aiMissingInfo: quoteAiMissingInfoFieldSchema,
  })
      .superRefine((value, ctx) => {
    const subtotalInCents = value.items.reduce(
      (sum, item) => sum + item.quantity * item.unitPriceInCents,
      0,
    );

    const hasDiscountIntent = typeof value.discountValue === "string";

    if (typeof value.discountValue === "string") {
      const discountType = value.discountType ?? "amount";
      const parsed =
        discountType === "percentage"
          ? parseQuoteMoneyPercentage(value.discountValue)
          : parseQuoteMoneyAmountToCents(value.discountValue);

      if (parsed === null) {
        ctx.addIssue({
          code: "custom",
          path: ["discountValue"],
          message:
            discountType === "percentage"
              ? "Enter a discount percentage between 0 and 100."
              : "Enter a valid discount amount.",
        });
      }
    }

    if (typeof value.taxValue === "string") {
      const taxType = value.taxType ?? "amount";
      const parsed =
        taxType === "percentage"
          ? parseQuoteMoneyPercentage(value.taxValue)
          : parseQuoteMoneyAmountToCents(value.taxValue);

      if (parsed === null) {
        ctx.addIssue({
          code: "custom",
          path: ["taxValue"],
          message:
            taxType === "percentage"
              ? "Enter a tax percentage between 0 and 100."
              : "Enter a valid tax amount.",
        });
      }
    }

    const discountInCents = hasDiscountIntent
      ? calculateQuoteDiscountAndTax({
          subtotalInCents,
          discountValue: value.discountValue ?? "",
          discountType: value.discountType ?? "amount",
          taxValue: value.taxValue ?? "",
          taxType: value.taxType ?? "amount",
        }).discountInCents
      : value.discountInCents;

    if (discountInCents > subtotalInCents) {
      ctx.addIssue({
        code: "custom",
        path: [hasDiscountIntent ? "discountValue" : "discountInCents"],
        message: "Discount cannot be larger than the subtotal.",
      });
    }

    if (value.customerContactMethod.toLowerCase() === "email") {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(value.customerContactHandle)) {
        ctx.addIssue({
          code: "custom",
          path: ["customerContactHandle"],
          message: "Enter a valid email address.",
        });
      }
    }
  })
      .transform((value) => {
    // The contact method is compared case-sensitively when the quote is
    // persisted, so a capitalised value would silently null the customer
    // email. Normalise it once, at the boundary.
    const normalized: typeof value = {
      ...value,
      customerContactMethod: value.customerContactMethod.toLowerCase(),
    };

    const hasIntent =
      typeof normalized.discountValue === "string" ||
      typeof normalized.taxValue === "string";

    if (!hasIntent) {
      return normalized;
    }

    const subtotalInCents = normalized.items.reduce(
      (sum, item) => sum + item.quantity * item.unitPriceInCents,
      0,
    );
    const resolved = calculateQuoteDiscountAndTax({
      subtotalInCents,
      discountValue: normalized.discountValue ?? "",
      discountType: normalized.discountType ?? "amount",
      taxValue: normalized.taxValue ?? "",
      taxType: normalized.taxType ?? "amount",
    });

    return {
      ...normalized,
      discountInCents: resolved.discountInCents,
      taxInCents: resolved.taxInCents,
    };
  });

export type QuoteEditorInput = z.infer<typeof quoteEditorSchema>;
