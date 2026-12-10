/** Business action shared helpers: lifecycle guards, cache tags, cookie clearing. */
import "server-only";

import { revalidatePath, updateTag } from "next/cache";
import { cookies } from "next/headers";

import {
  getBusinessAnalyticsCacheTags,
  getServicesCacheTags,
  getBusinessInquiryListCacheTags,
  getBusinessMembersCacheTags,
  getBusinessOverviewCacheTags,
  getBusinessQuoteListCacheTags,
  getBusinessSettingsCacheTags,
  getPublicBusinessProfileCacheTags,
  uniqueCacheTags,
} from "@/lib/cache/business-tags";
import {
  getUserBusinessContextCacheTags,
  getUserMembershipsCacheTags,
} from "@/lib/cache/shell-tags";
import {
  activeBusinessSlugCookieName,
  homePath,
  getBusinessHomePath,
  getBusinessServicesPath,
  getBusinessPath,
  getBusinessSettingsPath,
} from "@/features/businesses/routes";
import type {
  BusinessRecordActionState,

  CreateBusinessActionState,
} from "@/features/businesses/types";

export const initialCreateState: CreateBusinessActionState = {};
export const initialBusinessRecordState: BusinessRecordActionState = {};

export function isMismatchedLifecycleTarget(
  requestedBusinessId: string,
  scopedBusinessId: string,
): boolean {
  return requestedBusinessId !== scopedBusinessId;
}

export function mismatchedLifecycleResponse(): BusinessRecordActionState {
  return {
    error: "That business could not be found.",
  };
}

export function updateBusinessCacheTags(businessId: string) {
  for (const tag of uniqueCacheTags([
    ...getBusinessSettingsCacheTags(businessId),
    ...getBusinessMembersCacheTags(businessId),
    ...getServicesCacheTags(businessId),
    ...getBusinessInquiryListCacheTags(businessId),
    ...getBusinessQuoteListCacheTags(businessId),
    ...getBusinessAnalyticsCacheTags(businessId),
    ...getBusinessOverviewCacheTags(businessId),
  ])) {
    updateTag(tag);
  }
}

export function updatePublicBusinessProfileCacheTags(businessSlug: string) {
  for (const tag of getPublicBusinessProfileCacheTags(businessSlug)) {
    updateTag(tag);
  }
}

export function updateUserBusinessMembershipCacheTags({
  userId,
  businessSlug,
}: {
  userId: string;
  businessSlug: string;
}) {
  for (const tag of uniqueCacheTags([
    ...getUserMembershipsCacheTags(userId),
    ...getUserBusinessContextCacheTags(userId, businessSlug),
  ])) {
    updateTag(tag);
  }
}

export function revalidateBusinessLifecyclePaths({
  businessSlug,
}: {
  businessSlug: string;
}) {
  revalidatePath(homePath);
  revalidatePath(getBusinessPath(businessSlug));
  revalidatePath(getBusinessSettingsPath(businessSlug));
  revalidatePath(getBusinessHomePath(businessSlug), "layout");
  revalidatePath(getBusinessSettingsPath(businessSlug, "general"));
  revalidatePath(getBusinessServicesPath(businessSlug));
  revalidatePath(`/inquire/${businessSlug}`);
}

export async function clearActiveBusinessCookieIfNeeded(businessSlug: string) {
  const cookieStore = await cookies();

  if (cookieStore.get(activeBusinessSlugCookieName)?.value === businessSlug) {
    cookieStore.delete(activeBusinessSlugCookieName);
  }
}
