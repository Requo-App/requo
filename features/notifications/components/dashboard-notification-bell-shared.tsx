"use client";

import {
  Bell,
  CircleCheckBig,
  CircleX,
  Edit,
  MailPlus,
  UserCheck,
  UserX,
} from "lucide-react";

import type {
  BusinessNotificationBellView,
  BusinessNotificationType,
} from "@/features/notifications/types";

/** Shared types, realtime channel-id minting, and notification icons for the dashboard bell. */

export type DashboardNotificationBellProps = {
  businessId: string;
  businessSlug: string;
  initialView: BusinessNotificationBellView;
  userId: string;
};

export type RealtimeNotificationRow = {
  id: string;
  inquiry_id: string | null;
  quote_id: string | null;
  summary: string;
  title: string;
  type: BusinessNotificationType;
  created_at: string;
};

export type RealtimeNotificationStateRow = {
  last_read_at: string | null;
};

export type RealtimeInquiryRow = {
  id: string;
};

export type SupabaseBrowserClient = ReturnType<
  typeof import("@/lib/supabase/browser").createSupabaseBrowserClient
>;
export type RealtimeChannel = ReturnType<SupabaseBrowserClient["channel"]>;

let realtimeChannelSequence = 0;

export function createRealtimeChannelId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  realtimeChannelSequence += 1;
  return `${Date.now().toString(36)}-${realtimeChannelSequence.toString(36)}`;
}

export function getNotificationIcon(type: BusinessNotificationType) {
  switch (type) {
    case "public_inquiry_submitted":
      return MailPlus;
    case "quote_customer_accepted":
      return CircleCheckBig;
    case "quote_customer_rejected":
      return CircleX;
    case "quote_revision_requested":
      return Edit;
    case "business_member_invite_accepted":
      return UserCheck;
    case "business_member_invite_declined":
      return UserX;
    default:
      return Bell;
  }
}
