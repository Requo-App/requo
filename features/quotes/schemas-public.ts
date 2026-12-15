/** Public quote schemas: acceptance response and revision requests. */
import { z } from "zod";

import {
  emptyToUndefined,
  firstString,
} from "@/lib/zod-helpers";

export const quoteAcceptanceValidationMessages = {
  signerName: "Enter your name to accept this quote.",
  confirmation: "Confirm that you agree to the scope, pricing, and terms.",
} as const;

export const publicQuoteResponseSchema = z
  .object({
    response: z.enum(["accepted", "rejected"], {
      error: () => "Choose whether to accept or decline this quote.",
    }),
    message: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .max(1200, "Customer response messages must be 1,200 characters or fewer.")
        .optional(),
    ),
    signerName: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .max(120, "Name must be 120 characters or fewer.")
        .optional(),
    ),
    confirmed: z.preprocess((value) => {
      if (value === true || value === "true" || value === "on" || value === "1") return true;
      return emptyToUndefined(value) === undefined ? undefined : false;
    }, z.boolean().optional()),
    expectedVersion: z.preprocess((value) => {
      const first = firstString(value);
      if (first == null || String(first).trim() === "") return value;
      const parsed = Number(String(first).trim());
      return Number.isFinite(parsed) ? parsed : value;
    }, z.number().int().min(1, "Enter a valid quote version.")),
  })
  .superRefine((data, ctx) => {
    if (data.response !== "accepted") return;
    const name = data.signerName?.trim() ?? "";
    if (name.length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["signerName"],
        message: quoteAcceptanceValidationMessages.signerName,
      });
    }
    if (data.confirmed !== true) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmed"],
        message: quoteAcceptanceValidationMessages.confirmation,
      });
    }
  });

const revisionItemCommentSchema = z.object({
  itemId: z.string().trim().min(1).max(128),
  itemDescription: z.string().trim().max(400),
  comment: z.string().trim().min(1, "Enter a comment.").max(600, "Comment must be 600 characters or fewer."),
});

export const publicQuoteRevisionRequestSchema = z.object({
  message: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .max(2000, "Revision message must be 2,000 characters or fewer.")
      .optional(),
  ),
  itemComments: z.preprocess((value) => {
    if (value == null) {
      return [];
    }

    if (typeof value !== "string") {
      return value;
    }

    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }, z.array(revisionItemCommentSchema).max(50).default([])),
});

