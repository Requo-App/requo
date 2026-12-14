/** Legacy migration and normalization for email template configs (single canonical entry point). */
import {
  emailBlockTypes,
  type BlockStyle,
  type EmailBlockType,
  type EmailTemplateBlock,
  type EmailTemplateKind,
  type InvoiceEmailTemplateConfigV2,
  type InvoiceEmailTemplateStored,
  type QuoteEmailTemplateConfig,
  type QuoteEmailTemplateConfigV2,
  type QuoteEmailTemplateStored,
  type QuoteFollowUpTemplateConfigV2,
  type QuoteFollowUpTemplateStored,
} from "./email-templates-types";
import {
  DEFAULT_BLOCK_CONTENT,
  DEFAULT_EMAIL_BLOCK_ORDER,
  DEFAULT_EMAIL_SUBJECT,
  DEFAULT_FOLLOW_UP_BLOCK_ORDER,
  DEFAULT_FOLLOW_UP_EMAIL_SUBJECT,
  DEFAULT_INVOICE_BLOCK_ORDER,
  DEFAULT_INVOICE_EMAIL_SUBJECT,
  MAX_EMAIL_TEMPLATE_BLOCKS,
  defaultEmailBlocks,
  defaultQuoteEmailTemplate,
  getDefaultContentForBlockType,
  isSingletonEmailBlockType,
  makeSingletonBlock,
} from "./email-templates-defaults";

// Legacy migration + normalization (single canonical entry point)
// ---------------------------------------------------------------------------

function isV2Config(value: unknown): value is QuoteEmailTemplateConfigV2 {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return candidate.version === 2 && Array.isArray(candidate.blocks);
}

function sanitizeStyle(style: unknown): BlockStyle | undefined {
  if (!style || typeof style !== "object") return undefined;
  const input = style as Record<string, unknown>;
  const output: BlockStyle = {};
  if (input.align === "left" || input.align === "center" || input.align === "right") {
    output.align = input.align;
  }
  if (input.fontSize === "sm" || input.fontSize === "md" || input.fontSize === "lg") {
    output.fontSize = input.fontSize;
  }
  if (typeof input.textColor === "string" && input.textColor.length <= 32) {
    const color = input.textColor.trim();
    if (
      color === "default" ||
      color === "muted" ||
      /^#[0-9a-fA-F]{6}$/.test(color)
    ) {
      output.textColor = color as BlockStyle["textColor"];
    }
  }
  if (typeof input.buttonColor === "string" && /^#[0-9a-fA-F]{6}$/.test(input.buttonColor.trim())) {
    output.buttonColor = input.buttonColor.trim();
  }
  if (
    typeof input.buttonTextColor === "string" &&
    /^#[0-9a-fA-F]{6}$/.test(input.buttonTextColor.trim())
  ) {
    output.buttonTextColor = input.buttonTextColor.trim();
  }
  if (
    input.spacing === "compact" ||
    input.spacing === "comfortable" ||
    input.spacing === "spacious"
  ) {
    output.spacing = input.spacing;
  }
  return Object.keys(output).length ? output : undefined;
}

function sanitizeBlock(block: unknown, fallbackId: string): EmailTemplateBlock | null {
  if (!block || typeof block !== "object") return null;
  const input = block as Record<string, unknown>;
  const type = input.type;
  if (typeof type !== "string" || !(emailBlockTypes as readonly string[]).includes(type)) {
    return null;
  }
  const blockType = type as EmailBlockType;
  const rawId = typeof input.id === "string" && input.id.trim() ? input.id.trim() : fallbackId;
  const id = rawId.slice(0, 64);
  const visible = input.visible === false ? false : true;
  const sanitized: EmailTemplateBlock = { id, type: blockType, visible };
  if (typeof input.content === "string") {
    sanitized.content = input.content.slice(0, 2000);
  }
  const style = sanitizeStyle(input.style);
  if (style) sanitized.style = style;
  return sanitized;
}

/**
 * Convert a legacy V1 config into V2 blocks, preserving exact custom content.
 * Quote-data blocks use the new default structure.
 */
export function migrateLegacyConfigToBlocks(
  legacy: QuoteEmailTemplateConfig | null | undefined,
): QuoteEmailTemplateConfigV2 {
  const pick = (value: string | null | undefined, fallback: string) => {
    const trimmed = value?.trim();
    return trimmed ? value!.trim() : fallback;
  };
  const subject = pick(legacy?.subject, DEFAULT_EMAIL_SUBJECT);
  const blocks: EmailTemplateBlock[] = [
    { id: "greeting", type: "greeting", content: pick(legacy?.greeting, DEFAULT_BLOCK_CONTENT.greeting), visible: true },
    { id: "intro", type: "intro", content: pick(legacy?.introText, DEFAULT_BLOCK_CONTENT.intro), visible: true },
    { id: "summary", type: "summary", visible: true },
    { id: "line-items", type: "line-items", visible: true },
    { id: "totals", type: "totals", visible: true },
    { id: "cta", type: "cta", content: pick(legacy?.ctaLabel, DEFAULT_BLOCK_CONTENT.cta), visible: true },
    { id: "notes", type: "notes", visible: true },
    { id: "signature", type: "signature", visible: true },
    { id: "closing", type: "closing", content: pick(legacy?.closingText, DEFAULT_BLOCK_CONTENT.closing), visible: true },
  ];
  return { version: 2, subject, blocks };
}

type NormalizeOptions = {
  kind: EmailTemplateKind;
  defaultSubject: string;
  defaultOrder: readonly EmailBlockType[];
  requireCta: boolean;
  allowCta: boolean;
  dropTypes?: readonly EmailBlockType[];
};

function ensureTextContentSlot(
  sanitized: EmailTemplateBlock,
  kind: EmailTemplateKind,
) {
  if (
    (sanitized.type === "greeting" ||
      sanitized.type === "intro" ||
      sanitized.type === "text" ||
      sanitized.type === "cta" ||
      sanitized.type === "closing") &&
    typeof sanitized.content !== "string"
  ) {
    sanitized.content = getDefaultContentForBlockType(sanitized.type, kind);
  }
}

function normalizeGenericTemplate(
  stored: unknown,
  options: NormalizeOptions,
): { version: 2; subject: string; blocks: EmailTemplateBlock[] } {
  const { kind, defaultSubject, defaultOrder, requireCta, allowCta, dropTypes } =
    options;
  if (!stored || typeof stored !== "object") {
    return {
      version: 2,
      subject: defaultSubject,
      blocks: defaultEmailBlocks(kind),
    };
  }
  const candidate = stored as { subject?: unknown; blocks?: unknown };
  const rawSubject =
    typeof candidate.subject === "string" ? candidate.subject.trim() : "";
  const subject = rawSubject || defaultSubject;
  const rawBlocks = Array.isArray(candidate.blocks) ? candidate.blocks : [];

  const seenSingletons = new Set<string>();
  const cleaned: EmailTemplateBlock[] = [];
  rawBlocks.forEach((block, index) => {
    const sanitized = sanitizeBlock(block, `blk_${index}`);
    if (!sanitized) return;
    if (dropTypes?.includes(sanitized.type)) return;
    if (!allowCta && sanitized.type === "cta") {
      sanitized.type = "text";
      sanitized.content =
        typeof sanitized.content === "string" ? sanitized.content : "";
      sanitized.id = `${sanitized.id}_text`;
    }
    if (isSingletonEmailBlockType(sanitized.type)) {
      if (seenSingletons.has(sanitized.type)) return;
      seenSingletons.add(sanitized.type);
    }
    ensureTextContentSlot(sanitized, kind);
    cleaned.push(sanitized);
  });

  for (const type of defaultOrder) {
    if (type === "cta" && !allowCta) continue;
    if (!seenSingletons.has(type)) {
      // CTA is backfilled below when required; skip here to place it well.
      if (type === "cta" && requireCta) continue;
      cleaned.push(makeSingletonBlock(type, kind));
      seenSingletons.add(type);
    }
  }

  const ctaBlocks = cleaned.filter((block) => block.type === "cta");
  if (requireCta) {
    if (!ctaBlocks.length) {
      const anchorIndex = cleaned.findIndex((block) =>
        kind === "follow-up"
          ? block.type === "intro"
          : block.type === "totals",
      );
      const cta = makeSingletonBlock("cta", kind);
      if (anchorIndex >= 0) {
        cleaned.splice(anchorIndex + 1, 0, cta);
      } else {
        cleaned.push(cta);
      }
    } else {
      let first = true;
      for (const cta of ctaBlocks) {
        if (first) {
          cta.visible = true;
          if (!cta.content?.trim()) {
            cta.content = getDefaultContentForBlockType("cta", kind);
          }
          first = false;
        } else {
          cta.type = "text";
          cta.content = typeof cta.content === "string" ? cta.content : "";
          cta.id = `${cta.id}_text`;
        }
      }
    }
  } else if (allowCta) {
    // Optional CTA: keep at most one, force visible + label when present.
    let first = true;
    for (const cta of ctaBlocks) {
      if (first) {
        cta.visible = true;
        if (!cta.content?.trim()) {
          cta.content = getDefaultContentForBlockType("cta", kind);
        }
        first = false;
      } else {
        cta.type = "text";
        cta.content = typeof cta.content === "string" ? cta.content : "";
        cta.id = `${cta.id}_text`;
      }
    }
  }

  return { version: 2, subject, blocks: cleaned.slice(0, MAX_EMAIL_TEMPLATE_BLOCKS) };
}

/**
 * Canonical normalization: null → defaults, V1 → migrated, V2 → repaired.
 * Repairs: drops unknown types, dedupes singletons (first wins), ensures
 * exactly one visible CTA, clamps to MAX_EMAIL_TEMPLATE_BLOCKS.
 */
export function normalizeQuoteEmailTemplate(
  stored: QuoteEmailTemplateStored,
): QuoteEmailTemplateConfigV2 {
  if (!stored) {
    return defaultQuoteEmailTemplate();
  }
  if (!isV2Config(stored)) {
    return migrateLegacyConfigToBlocks(stored as QuoteEmailTemplateConfig);
  }
  return normalizeGenericTemplate(stored, {
    kind: "quote",
    defaultSubject: DEFAULT_EMAIL_SUBJECT,
    defaultOrder: DEFAULT_EMAIL_BLOCK_ORDER,
    requireCta: true,
    allowCta: true,
    dropTypes: ["payment-terms"],
  });
}

export function normalizeInvoiceEmailTemplate(
  stored: InvoiceEmailTemplateStored,
): InvoiceEmailTemplateConfigV2 {
  return normalizeGenericTemplate(stored ?? null, {
    kind: "invoice",
    defaultSubject: DEFAULT_INVOICE_EMAIL_SUBJECT,
    defaultOrder: DEFAULT_INVOICE_BLOCK_ORDER,
    requireCta: false,
    allowCta: true,
    dropTypes: [],
  });
}

export function normalizeQuoteFollowUpTemplate(
  stored: QuoteFollowUpTemplateStored,
): QuoteFollowUpTemplateConfigV2 {
  return normalizeGenericTemplate(stored ?? null, {
    kind: "follow-up",
    defaultSubject: DEFAULT_FOLLOW_UP_EMAIL_SUBJECT,
    defaultOrder: DEFAULT_FOLLOW_UP_BLOCK_ORDER,
    requireCta: true,
    allowCta: true,
    dropTypes: ["summary", "line-items", "totals", "notes", "payment-terms"],
  });
}

export function normalizeEmailTemplateForKind(
  kind: EmailTemplateKind,
  stored: unknown,
) {
  if (kind === "invoice")
    return normalizeInvoiceEmailTemplate(
      stored as InvoiceEmailTemplateStored,
    );
  if (kind === "follow-up")
    return normalizeQuoteFollowUpTemplate(
      stored as QuoteFollowUpTemplateStored,
    );
  return normalizeQuoteEmailTemplate(stored as QuoteEmailTemplateStored);
}


