/** Quote status/channel/library constant lists and their derived union types. */

export const quoteStatuses = [
  "draft",
  "sent",
  "revision_requested",
  "accepted",
  "rejected",
  "expired",
  "voided",
] as const;
export const quoteRecordViews = ["active", "archived"] as const;

export type QuoteStatus = (typeof quoteStatuses)[number];
export const quoteStatusFilterValues = ["all", ...quoteStatuses] as const;
export type QuoteStatusFilterValue = (typeof quoteStatusFilterValues)[number];
export type QuoteRecordView = (typeof quoteRecordViews)[number];
export const quoteDeliveryMethods = ["requo", "manual"] as const;
export const quoteSendChannels = [
  "email",
  "sms",
  "whatsapp",
  "messenger",
  "instagram",
  "phone",
  "other",
] as const;
export type QuoteSendChannel = (typeof quoteSendChannels)[number];
export type QuoteDeliveryMethod = (typeof quoteDeliveryMethods)[number];
export const quoteReminderKinds = ["follow_up_due", "expiring_soon"] as const;
export type QuoteReminderKind = (typeof quoteReminderKinds)[number];
export const quoteLibraryEntryKinds = ["block", "package", "template"] as const;
export type QuoteLibraryEntryKind = (typeof quoteLibraryEntryKinds)[number];
