/** Notification settings form config: toggle definitions, field keys, push setup state, props. */

import type {
  BusinessNotificationSettingsActionState,
  BusinessSettingsView,
} from "@/features/settings/types";

/* ── Notification toggle config ─────────────────────────────────────────── */

export type NotificationChannel = "inApp" | "push";

export type NotificationToggleConfig = {
  id: string;
  label: string;
  description: string;
  channel: NotificationChannel;
  fieldKey: NotificationFieldKey;
};

export const inAppToggles: NotificationToggleConfig[] = [
  {
    id: "newInquiry",
    label: "New inquiry received",
    description: "A customer submits an inquiry form.",
    channel: "inApp",
    fieldKey: "notifyInAppOnNewInquiry",
  },
  {
    id: "followUpReminder",
    label: "Follow-up reminder",
    description: "An inquiry hasn't had a response in a while.",
    channel: "inApp",
    fieldKey: "notifyInAppOnFollowUpReminder",
  },
  {
    id: "quoteSent",
    label: "Quote sent",
    description: "A quote is sent to a customer.",
    channel: "inApp",
    fieldKey: "notifyInAppOnQuoteSent",
  },
  {
    id: "quoteResponse",
    label: "Quote response",
    description: "A customer accepts or declines a quote.",
    channel: "inApp",
    fieldKey: "notifyInAppOnQuoteResponse",
  },
  {
    id: "quoteExpiring",
    label: "Quote expiring",
    description: "A sent quote is about to expire.",
    channel: "inApp",
    fieldKey: "notifyInAppOnQuoteExpiring",
  },
  {
    id: "memberInviteResponse",
    label: "Member invite response",
    description: "A team member accepts or declines an invite.",
    channel: "inApp",
    fieldKey: "notifyInAppOnMemberInviteResponse",
  },
];

export const pushToggles: NotificationToggleConfig[] = [
  {
    id: "newInquiry",
    label: "New inquiry received",
    description: "A customer submits an inquiry form.",
    channel: "push",
    fieldKey: "notifyPushOnNewInquiry",
  },
  {
    id: "quoteSent",
    label: "Quote sent",
    description: "A quote is sent to a customer.",
    channel: "push",
    fieldKey: "notifyPushOnQuoteSent",
  },
  {
    id: "quoteResponse",
    label: "Quote response",
    description: "A customer accepts or declines a quote.",
    channel: "push",
    fieldKey: "notifyPushOnQuoteResponse",
  },
  {
    id: "memberInviteResponse",
    label: "Member invite response",
    description: "A team member accepts or declines an invite.",
    channel: "push",
    fieldKey: "notifyPushOnMemberInviteResponse",
  },
];

/* ── All field keys ──────────────────────────────────────────────────────── */

export type NotificationFieldKey =
  | "notifyInAppOnNewInquiry"
  | "notifyInAppOnQuoteSent"
  | "notifyInAppOnQuoteResponse"
  | "notifyInAppOnMemberInviteResponse"
  | "notifyPushOnNewInquiry"
  | "notifyPushOnQuoteSent"
  | "notifyPushOnQuoteResponse"
  | "notifyPushOnMemberInviteResponse"
  | "notifyInAppOnFollowUpReminder"
  | "notifyInAppOnQuoteExpiring";

export const allFieldKeys: NotificationFieldKey[] = [
  "notifyInAppOnNewInquiry",
  "notifyInAppOnQuoteSent",
  "notifyInAppOnQuoteResponse",
  "notifyInAppOnMemberInviteResponse",
  "notifyPushOnNewInquiry",
  "notifyPushOnQuoteSent",
  "notifyPushOnQuoteResponse",
  "notifyPushOnMemberInviteResponse",
  "notifyInAppOnFollowUpReminder",
  "notifyInAppOnQuoteExpiring",
];

export const pushFieldKeys = [
  "notifyPushOnNewInquiry",
  "notifyPushOnQuoteSent",
  "notifyPushOnQuoteResponse",
  "notifyPushOnMemberInviteResponse",
] satisfies NotificationFieldKey[];

export type PushSetupState =
  | "checking"
  | "ready"
  | "needs-enable"
  | "unsupported"
  | "blocked"
  | "not-configured";

export function isPushFieldKey(
  fieldKey: NotificationFieldKey,
): fieldKey is (typeof pushFieldKeys)[number] {
  return (pushFieldKeys as readonly NotificationFieldKey[]).includes(fieldKey);
}

/* ── Props ───────────────────────────────────────────────────────────────── */

export type BusinessNotificationSettingsFormProps = {
  action: (
    state: BusinessNotificationSettingsActionState,
    formData: FormData,
  ) => Promise<BusinessNotificationSettingsActionState>;
  sendTestPushAction?: () => Promise<{ success?: string; error?: string }>;
  businessId: string;
  settings: Pick<BusinessSettingsView, NotificationFieldKey>;
};
