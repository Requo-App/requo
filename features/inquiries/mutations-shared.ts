/**
 * Inquiry mutation shared types and the legacy archived-status normalizer
 * used by creation and lifecycle mutations.
 */
import "server-only";

import {
  type PublicInquirySubmissionInput,
} from "@/features/inquiries/schemas";
import type {
  InquiryStatus,
  InquirySourceValue,
} from "@/features/inquiries/types";
import type { PublicInquiryBusiness } from "@/features/inquiries/types";

export type InquirySubmissionBusinessRef = Pick<
  PublicInquiryBusiness,
  "id" | "name" | "slug"
> & {
  form?: PublicInquiryBusiness["form"] | null;
};

export type CreateInquirySubmissionInput = {
  business: InquirySubmissionBusinessRef;
  submission: PublicInquirySubmissionInput;
  actorUserId: string | null;
  source: InquirySourceValue;
  activity: {
    type: string;
    summary: string;
  };
  notifyInAppOnNewInquiry: boolean;
  /** Attribution + routing flags for AI-assisted creation paths. */
  aiAssisted?: boolean;
  escalated?: boolean;
};

export type CreatePublicInquirySubmissionResult = {
  inquiryId: string;
  attachmentName: string | null;
};

export function normalizeLegacyArchivedInquiryStatus(status: InquiryStatus) {
  return status === "archived" ? "waiting" : status;
}

export type UpdateInquiryRecordStateForBusinessInput = {
  businessId: string;
  inquiryId: string;
  actorUserId: string;
};

/**
 * Shared per-business read receipt: opening the inquiry detail marks it
 * viewed for the whole business. Idempotent single UPDATE — only rows with
 * `firstViewedAt IS NULL` change. No activity/audit row: views must not
 * pollute the inquiry timeline. Returns whether this call marked the row.
 */
