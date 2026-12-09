/**
 * Shared settings-action helpers: live form-limit message and cache/path revalidation. No "use server" here — plain server helpers for the action modules.
 */
import "server-only";

import { revalidatePath, updateTag } from "next/cache";

import {
  uniqueCacheTags,
} from "@/lib/cache/business-tags";
import {
  getBusinessServicePath,
  getBusinessServicePreviewPath,
  getBusinessServicesPath,
  getBusinessSettingsPath,
} from "@/features/businesses/routes";
import { getBusinessPublicInquiryUrl } from "@/features/settings/utils";
import type { PlanTier } from "@/lib/plans/plans";
import { getUsageLimit } from "@/lib/plans/usage-limits";

export function getLiveFormLimitMessage(plan: PlanTier): string {
  const limit = getUsageLimit(plan, "liveServicesPerBusiness");

  return `This plan supports ${limit ?? "no"} live service${
    limit === 1 ? "" : "s"
  }. Archive a service or upgrade to publish another.`;
}

export function updateCacheTags(tags: string[]) {
  for (const tag of uniqueCacheTags(tags)) {
    updateTag(tag);
  }
}

export function revalidateServicePaths(
  businessSlug: string,
  serviceSlug: string,
) {
  revalidatePath(getBusinessServicesPath(businessSlug));
  revalidatePath(getBusinessServicePath(businessSlug, serviceSlug));
  revalidatePath(getBusinessServicePreviewPath(businessSlug, serviceSlug));
  revalidatePath(getBusinessPublicInquiryUrl(businessSlug, serviceSlug));
}

export function revalidateBusinessDefaultInquiryPaths(businessSlug: string) {
  revalidatePath(getBusinessPublicInquiryUrl(businessSlug));
  revalidatePath(`${getBusinessSettingsPath(businessSlug)}/inquiry-form`);
  revalidatePath(`${getBusinessSettingsPath(businessSlug)}/inquiry-page`);
  revalidatePath(`${getBusinessSettingsPath(businessSlug)}/inquiry-page/preview`);
}
