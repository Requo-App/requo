/** Quote status/record-state/library-kind/reminder label, tone, and icon catalogues with getters. */
import {
  Archive,
  Ban,
  CircleCheck,
  CircleX,
  Clock3,
  FileText,
  Send,
} from "lucide-react";

import type { StatusTone } from "@/components/shared/status-badge";
import type {
  QuoteLibraryEntryKind,
  QuoteReminderKind,
  QuoteStatus,
} from "@/features/quotes/types";

export const quoteStatusLabels: Record<QuoteStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  revision_requested: "Revision requested",
  accepted: "Accepted",
  rejected: "Rejected",
  expired: "Expired",
  voided: "Voided",
};

/**
 * Semantic tone per status — the colour lives in `components/shared/status-badge`.
 *
 * Exhaustive `Record`, so adding a `QuoteStatus` member fails the typecheck
 * until a tone is chosen for it.
 */
export const quoteStatusTones: Record<QuoteStatus, StatusTone> = {
  draft: "progress",
  sent: "active",
  revision_requested: "warning",
  accepted: "success",
  rejected: "danger",
  expired: "attention",
  voided: "neutral",
};

export const quoteStatusIcons = {
  draft: FileText,
  sent: Send,
  revision_requested: Clock3,
  accepted: CircleCheck,
  rejected: CircleX,
  expired: Clock3,
  voided: Ban,
} as const;

export const quoteRecordStateLabels = {
  archived: "Archived",
} as const;

export const quoteRecordStateTones = {
  archived: "neutral",
} as const satisfies Record<"archived", StatusTone>;

export const quoteRecordStateIcons = {
  archived: Archive,
} as const;

export const quoteLibraryEntryKindLabels: Record<QuoteLibraryEntryKind, string> = {
  block: "Pricing block",
  package: "Service package",
  template: "Quote template",
};

export const quoteReminderLabels: Record<QuoteReminderKind, string> = {
  follow_up_due: "Follow up due",
  expiring_soon: "Expiring soon",
};

export const quoteReminderTones: Record<QuoteReminderKind, StatusTone> = {
  follow_up_due: "attention",
  expiring_soon: "warning",
};

export function getQuoteStatusLabel(status: QuoteStatus) {
  // Runtime strings (legacy rows) must not resolve through the prototype.
  return Object.hasOwn(quoteStatusLabels, status)
    ? quoteStatusLabels[status]
    : status;
}

export function getQuoteLibraryEntryKindLabel(kind: QuoteLibraryEntryKind) {
  return Object.hasOwn(quoteLibraryEntryKindLabels, kind)
    ? quoteLibraryEntryKindLabels[kind]
    : kind;
}

export function getQuoteReminderLabel(kind: QuoteReminderKind) {
  return Object.hasOwn(quoteReminderLabels, kind)
    ? quoteReminderLabels[kind]
    : kind;
}

