/** Business creation actions: record recently opened, create business. */
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getValidationActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth/session";
import { detectDisplayCurrency } from "@/lib/billing/region";
import { newEntityId } from "@/lib/ids";
import { getBusinessActionContext } from "@/lib/db/business-access";
import {
  createBusinessForUser,
} from "@/features/businesses/mutations";
import {
  getBusinessQuotaExceededMessage,
  getBusinessQuotaForUser,
  isBusinessQuotaExceededError,
} from "@/features/businesses/quota";
import { recordRecentlyOpenedBusiness } from "@/features/businesses/recently-opened";
import {
  createBusinessSchema,
  parseBusinessServiceNames,
  recentlyOpenedBusinessSchema,
} from "@/features/businesses/schemas";
import {
  homePath,
  getBusinessHomePath,
} from "@/features/businesses/routes";
import type {
  CreateBusinessActionState,
} from "@/features/businesses/types";
import {
  initialCreateState,
  updatePublicBusinessProfileCacheTags,
  updateUserBusinessMembershipCacheTags,
} from "./actions-shared";

export async function recordRecentlyOpenedBusinessAction(
  businessSlug: string,
): Promise<{ ok: boolean }> {
  const validationResult = recentlyOpenedBusinessSchema.safeParse({
    businessSlug,
  });

  if (!validationResult.success) {
    return { ok: false };
  }

  const access = await getBusinessActionContext({
    businessSlug: validationResult.data.businessSlug,
    minimumRole: "staff",
  });

  if (!access.ok) {
    return { ok: false };
  }

  try {
    await recordRecentlyOpenedBusiness({
      businessId: access.businessContext.business.id,
      userId: access.user.id,
    });
    revalidatePath(homePath);

    return { ok: true };
  } catch (error) {
    console.error("Failed to record recently opened business.", error);

    return { ok: false };
  }
}

export async function createBusinessAction(
  prevState: CreateBusinessActionState = initialCreateState,
  formData: FormData,
): Promise<CreateBusinessActionState> {
  void prevState;

  const user = await requireUser();
  const validationResult = createBusinessSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    countryCode: formData.get("countryCode"),
    businessType: formData.get("businessType"),
    defaultCurrency: formData.get("defaultCurrency"),
    // Accepted for backward compatibility with existing forms but never
    // trusted: the primary key is always server-generated below to prevent
    // ID squatting and collision probing.
    businessId: formData.get("businessId"),
  });

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Check the highlighted fields and try again.",
    );
  }

  const businessAllowance = await getBusinessQuotaForUser({
    ownerUserId: user.id,
  });

  if (!businessAllowance.allowed) {
    return {
      error: getBusinessQuotaExceededMessage(businessAllowance),
    };
  }

  let redirectPath: string | null = null;

  try {
    const business = await createBusinessForUser({
      user,
      businessId: newEntityId(),
      defaultCurrency: validationResult.data.defaultCurrency,
      billingCurrency: await detectDisplayCurrency(),
      name: validationResult.data.name,
      preferredSlug: validationResult.data.slug,
      countryCode: validationResult.data.countryCode,
      businessType: validationResult.data.businessType,
      onboardingServices: parseBusinessServiceNames(formData.get("services")),
    });

    updateUserBusinessMembershipCacheTags({
      userId: user.id,
      businessSlug: business.slug,
    });
    // Invalidate any cached null under this slug so the newly created
    // public profile page starts serving fresh. Covers the edge case
    // where `/b/<slug>` was visited before the business existed and
    // the null was cached by the two-layer query.
    updatePublicBusinessProfileCacheTags(business.slug);
    revalidatePath(homePath);
    redirectPath = getBusinessHomePath(business.slug);
  } catch (error) {
    if (isBusinessQuotaExceededError(error)) {
      return {
        error: getBusinessQuotaExceededMessage(error.quota),
      };
    }

    console.error("Failed to create business.", error);

    return {
      error: "We couldn't create that business right now.",
    };
  }

  if (redirectPath) {
    redirect(redirectPath);
  }

  return {
    error: "We couldn't create that business right now.",
  };
}
