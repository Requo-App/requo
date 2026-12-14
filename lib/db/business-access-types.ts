/** Business context types and role ordering. */
import "server-only";

import { sql } from "drizzle-orm";

import type {
  BusinessRecordState,
} from "@/features/businesses/lifecycle";
import type { BusinessType } from "@/features/inquiries/business-types";
import type { PlanTier } from "@/lib/plans/plans";
import {
  type BusinessMemberRole,
} from "@/lib/business-members";
import {
  type AuthUser,
} from "@/lib/auth/session";
import {
  businessMembers,
} from "@/lib/db/schema";

export type BusinessContext = {
  membershipId: string;
  role: BusinessMemberRole;
  memberJoinedAt: Date;
  business: {
    id: string;
    plan: PlanTier;
    name: string;
    slug: string;
    businessType: BusinessType;
    logoStoragePath: string | null;
    updatedAt: Date;
    defaultCurrency: string;
    timezone: string;
    publicInquiryEnabled: boolean;
    recordState: BusinessRecordState;
    archivedAt: Date | null;
    lockedAt: Date | null;
    deletedAt: Date | null;
  };
};

export type BusinessActionBlockedReason =
  | "business_required"
  | "insufficient_role"
  | "business_locked_by_plan"
  | "business_not_active";

export type BusinessActionContextResult =
  | {
      ok: true;
      user: AuthUser;
      businessContext: BusinessContext;
    }
  | {
      ok: false;
      error: string;
      reason: BusinessActionBlockedReason;
    };

export type BusinessMessagingSettings = {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  contactEmail: string | null;
  defaultEmailSignature: string | null;
  quoteEmailTemplate: import("@/features/settings/email-templates").QuoteEmailTemplateConfigV2;
  invoiceEmailTemplate: import("@/features/settings/email-templates").InvoiceEmailTemplateConfigV2;
  quoteFollowUpTemplate: import("@/features/settings/email-templates").QuoteFollowUpTemplateConfigV2;
  notifyOnNewInquiry: boolean;
  notifyOnQuoteSent: boolean;
  notifyOnQuoteResponse: boolean;
  notifyOnMemberInviteResponse: boolean;
  notifyInAppOnNewInquiry: boolean;
  notifyInAppOnQuoteSent: boolean;
  notifyInAppOnQuoteResponse: boolean;
  notifyInAppOnMemberInviteResponse: boolean;
  notifyPushOnNewInquiry: boolean;
  notifyPushOnQuoteSent: boolean;
  notifyPushOnQuoteResponse: boolean;
  notifyPushOnMemberInviteResponse: boolean;
  notifyOnFollowUpReminder: boolean;
  notifyInAppOnFollowUpReminder: boolean;
  notifyOnQuoteExpiring: boolean;
  notifyInAppOnQuoteExpiring: boolean;
};

export function getBusinessRoleSortExpression() {
  return sql`case
    when ${businessMembers.role} = 'owner' then 0
    when ${businessMembers.role} = 'manager' then 1
    else 2
  end`;
}

