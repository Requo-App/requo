/** Email template settings schemas per kind (quote, invoice, follow-up). */
import { z } from "zod";

const emailBlockIdSchema = z
  .string()
  .trim()
  .min(1, "Block id is required.")
  .max(64, "Block id is too long.")
  .regex(/^[A-Za-z0-9_-]+$/, "Block id contains invalid characters.");

const emailBlockContentSchema = z.preprocess(
  (value) => (value == null ? "" : value),
  z
    .string()
    .max(2000, "Use 2000 characters or fewer.")
    .optional()
    .default(""),
);

const emailBlockStyleSchema = z
  .object({
    align: z.enum(["left", "center", "right"]).optional(),
    fontSize: z.enum(["sm", "md", "lg"]).optional(),
    textColor: z
      .union([
        z.enum(["default", "muted"]),
        z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #008060."),
      ])
      .optional(),
    buttonColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #008060.")
      .optional(),
    buttonTextColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #ffffff.")
      .optional(),
    spacing: z.enum(["compact", "comfortable", "spacious"]).optional(),
  })
  .strict()
  .optional();

const emailTemplateBlockSchema = z
  .object({
    id: emailBlockIdSchema,
    type: z.enum([
      "greeting",
      "intro",
      "text",
      "cta",
      "summary",
      "line-items",
      "totals",
      "notes",
      "payment-terms",
      "signature",
      "closing",
      "divider",
      "spacer",
    ]),
    content: emailBlockContentSchema,
    visible: z.preprocess(
      (value) => (value === undefined ? true : value),
      z.boolean(),
    ),
    style: emailBlockStyleSchema,
  })
  .strict()
  .superRefine((block, ctx) => {
    const maxForType =
      block.type === "greeting"
        ? 200
        : block.type === "cta"
          ? 60
          : block.type === "intro" || block.type === "text" || block.type === "closing"
            ? 400
            : 2000;
    if ((block.content ?? "").length > maxForType) {
      ctx.addIssue({
        code: "too_big",
        origin: "string",
        maximum: maxForType,
        inclusive: true,
        message: `Use ${maxForType} characters or fewer.`,
        path: ["content"],
      });
    }
  });

const SINGLETON_BLOCK_TYPES = new Set([
  "greeting",
  "intro",
  "summary",
  "line-items",
  "totals",
  "notes",
  "payment-terms",
  "signature",
  "closing",
  "cta",
]);

function makeEmailTemplateSettingsSchema({
  forbiddenTypes = [],
  requireCta,
  allowCta,
}: {
  forbiddenTypes?: string[];
  requireCta: boolean;
  allowCta: boolean;
}) {
  const forbidden = new Set(forbiddenTypes);
  return z
    .object({
      subject: z
        .string()
        .trim()
        .min(1, "Enter a subject line.")
        .max(200, "Use 200 characters or fewer."),
      blocks: z
        .array(emailTemplateBlockSchema)
        .min(1, "Add at least one block.")
        .max(20, "Use 20 blocks or fewer."),
    })
    .strict()
    .superRefine((value, ctx) => {
      const singletonCounts = new Map<string, number>();
      let ctaCount = 0;
      value.blocks.forEach((block) => {
        if (forbidden.has(block.type)) {
          ctx.addIssue({
            code: "custom",
            message: `The ${block.type} block is not available in this template.`,
            path: ["blocks"],
          });
        }
        if (SINGLETON_BLOCK_TYPES.has(block.type)) {
          singletonCounts.set(
            block.type,
            (singletonCounts.get(block.type) ?? 0) + 1,
          );
        }
        if (block.type === "cta") {
          ctaCount += 1;
          if (!allowCta) {
            ctx.addIssue({
              code: "custom",
              message: "This template does not support a call-to-action block.",
              path: ["blocks"],
            });
          }
          if (block.visible === false) {
            ctx.addIssue({
              code: "custom",
              message: "The call-to-action block must stay visible.",
              path: ["blocks"],
            });
          }
          if (!block.content?.trim()) {
            ctx.addIssue({
              code: "custom",
              message: "Enter a button label.",
              path: ["blocks"],
            });
          }
        }
      });
      for (const [type, count] of singletonCounts) {
        if (count > 1) {
          ctx.addIssue({
            code: "custom",
            message: `Only one ${type} block is allowed.`,
            path: ["blocks"],
          });
        }
      }
      if (requireCta && ctaCount === 0) {
        ctx.addIssue({
          code: "custom",
          message: "The template needs exactly one call-to-action block.",
          path: ["blocks"],
        });
      }
      if (ctaCount > 1) {
        ctx.addIssue({
          code: "custom",
          message: "Only one call-to-action block is allowed.",
          path: ["blocks"],
        });
      }
    });
}

export const businessEmailTemplateSettingsSchema =
  makeEmailTemplateSettingsSchema({
    forbiddenTypes: ["payment-terms"],
    requireCta: true,
    allowCta: true,
  });

export const businessInvoiceEmailTemplateSettingsSchema =
  makeEmailTemplateSettingsSchema({
    forbiddenTypes: [],
    requireCta: false,
    allowCta: true,
  });

export const businessQuoteFollowUpTemplateSettingsSchema =
  makeEmailTemplateSettingsSchema({
    forbiddenTypes: ["summary", "line-items", "totals", "notes", "payment-terms"],
    requireCta: true,
    allowCta: true,
  });

export const emailTemplateKindSchema = z.enum(["quote", "invoice", "follow-up"]);

export function getEmailTemplateSettingsSchemaForKind(
  kind: "quote" | "invoice" | "follow-up",
) {
  if (kind === "invoice") return businessInvoiceEmailTemplateSettingsSchema;
  if (kind === "follow-up") return businessQuoteFollowUpTemplateSettingsSchema;
  return businessEmailTemplateSettingsSchema;
}

export type BusinessEmailTemplateSettingsInput = z.infer<
  typeof businessEmailTemplateSettingsSchema
>;
