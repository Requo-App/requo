/**
 * Inquiry detail slices (core, attachments, notes, activities, related
 * quotes), intake gaps, and editor service option lookups.
 */
import "server-only";

import {
  listCriticalIntakeGaps,
} from "@/features/businesses/intake-bindings";
import {
  getEffectiveInquiryStatus as effectiveInquiryStatus,
  getInquiryRecordState as inquiryRecordState,
} from "@/features/inquiries/status-sql";

export const getEffectiveInquiryStatus = effectiveInquiryStatus;
export const getInquiryRecordState = inquiryRecordState;
import type {
  DashboardInquiryActivity,
  DashboardInquiryAttachment,
  DashboardInquiryDetail,
  DashboardInquiryDetailCore,
  DashboardInquiryNote,
  DashboardInquiryRelatedQuotes,
} from "@/features/inquiries/types";

import {
  getCachedInquiryDetailCore,
  type GetInquiryDetailForBusinessInput,
} from "./queries-detail-core";
import { getCachedInquiryAttachments } from "./queries-detail-attachments";
import {
  getCachedInquiryActivities,
  getCachedInquiryNotes,
  getCachedInquiryRelatedQuotes,
} from "./queries-detail-streams";

export {
  getInquiryEditorServiceForBusiness,
  getInquiryEditorServicesForBusiness,
  getServiceOptionsForBusiness,
} from "./queries-detail-editor-services";

/**
 * Whole-record inquiry payload.
 *
 * Composes the staged slices below so the print page, the export route,
 * and the integration tests keep resolving one record in a single call.
 */
export async function getInquiryDetailForBusiness({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryDetail | null> {
  const [core, attachments, notes, activities, relatedQuotes] =
    await Promise.all([
      getCachedInquiryDetailCore({ businessId, inquiryId }),
      getCachedInquiryAttachments({ businessId, inquiryId }),
      getCachedInquiryNotes({ businessId, inquiryId }),
      getCachedInquiryActivities({ businessId, inquiryId }),
      getCachedInquiryRelatedQuotes({ businessId, inquiryId }),
    ]);

  if (!core) {
    return null;
  }

  return {
    ...core,
    attachments,
    notes,
    activities,
    relatedQuotes,
  };
}

/** Core slice, for the inquiry detail page's own Suspense regions. */
export async function getInquiryDetailCoreForBusiness({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryDetailCore | null> {
  return getCachedInquiryDetailCore({ businessId, inquiryId });
}

/** Attachment metadata, for the inquiry detail page's attachments region. */
export async function getInquiryAttachmentsForBusiness({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryAttachment[]> {
  return getCachedInquiryAttachments({ businessId, inquiryId });
}

/** Owner notes, for the inquiry detail page's notes region. */
export async function getInquiryNotesForBusiness({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryNote[]> {
  return getCachedInquiryNotes({ businessId, inquiryId });
}

/** Activity log, for the inquiry detail page's activity region. */
export async function getInquiryActivitiesForBusiness({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryActivity[]> {
  return getCachedInquiryActivities({ businessId, inquiryId });
}

/** Related quotes, for the inquiry detail page's related-quotes region. */
export async function getInquiryRelatedQuotesForBusiness({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryRelatedQuotes | null> {
  return getCachedInquiryRelatedQuotes({ businessId, inquiryId });
}

/**
 * Missing critical intake answers for an older inquiry. Historical form
 * versions could omit a field that the active recipe now requires; the owner
 * collects the value here rather than recreating the inquiry.
 */
export async function getInquiryIntakeGapsForBusiness({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput) {
  return listCriticalIntakeGaps({ businessId, inquiryId });
}
