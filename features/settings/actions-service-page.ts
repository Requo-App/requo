/**
 * Public service-page settings server action.
 */
"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";

import { getValidationActionState } from "@/lib/action-state";
import {
  getServiceCacheTags,
  getServicesCacheTags,
  uniqueCacheTags,
} from "@/lib/cache/business-tags";
import {
  servicePageSettingsSchema,
} from "@/features/settings/schemas";
import type {
  ServicePageActionState,
} from "@/features/settings/types";
import {
  updateServicePageSettings,
} from "@/features/settings/mutations";
import {
  getOperationalBusinessActionContext,
} from "@/lib/db/business-access";
import {
  getBusinessServicePath,
} from "@/features/businesses/routes";
import {
  getServicePageSettingsForBusiness,
} from "@/features/settings/queries";

import { getLiveFormLimitMessage, updateCacheTags, revalidateServicePaths, revalidateBusinessDefaultInquiryPaths } from "./actions-shared";

export async function updateServicePageAction(
  serviceSlug: string,
  _prevState: ServicePageActionState,
  formData: FormData,
): Promise<ServicePageActionState> {
  const ownerAccess = await getOperationalBusinessActionContext();

  if (!ownerAccess.ok) {
    return {
      error: ownerAccess.error,
    };
  }

  const { user, businessContext } = ownerAccess;

  const validationResult = servicePageSettingsSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    businessType: formData.get("businessType"),
    publicInquiryEnabled: formData.get("publicInquiryEnabled"),
    template: formData.get("template"),
    showSupportingCards: formData.get("showSupportingCards"),
    showShowcaseImage: formData.get("showShowcaseImage"),
    showBusinessContact: formData.get("showBusinessContact"),
    eyebrow: formData.get("eyebrow"),
    headline: formData.get("headline"),
    description: formData.get("description"),
    brandTagline: formData.get("brandTagline"),
    formTitle: formData.get("formTitle"),
    formDescription: formData.get("formDescription"),
    thankYouMessage: formData.get("thankYouMessage"),
    businessContactPhone: formData.get("businessContactPhone"),
    businessContactEmail: formData.get("businessContactEmail"),
    businessFacebookUrl: formData.get("businessFacebookUrl"),
    businessInstagramUrl: formData.get("businessInstagramUrl"),
    businessTwitterXUrl: formData.get("businessTwitterXUrl"),
    businessLinkedinUrl: formData.get("businessLinkedinUrl"),
    showcaseImageUrl: formData.get("showcaseImageUrl"),
    showcaseImageFrame: formData.get("showcaseImageFrame"),
    showcaseImageSize: formData.get("showcaseImageSize"),
    showcaseImageCropX: formData.get("showcaseImageCropX"),
    showcaseImageCropY: formData.get("showcaseImageCropY"),
    showcaseImageCropZoom: formData.get("showcaseImageCropZoom"),
    cards: formData.get("cards"),
  });

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Check the service page details and try again.",
    );
  }

  let nextEditorPath: string | null = null;

  try {
    const values = validationResult.data;

    if (businessContext.role !== "owner") {
      const settings = await getServicePageSettingsForBusiness(
        businessContext.business.id,
        serviceSlug,
      );

      if (!settings) {
        return { error: "That service could not be found." };
      }

      values.publicInquiryEnabled = settings.publicInquiryEnabled;
    }

    const result = await updateServicePageSettings({
      businessId: businessContext.business.id,
      actorUserId: user.id,
      serviceSlug,
      values,
    });

    if (!result.ok) {
      if (result.reason === "slug-taken") {
        return {
          error: "Choose a different slug.",
          fieldErrors: {
            slug: ["This slug is already in use in this business."],
          },
        };
      }

      if (result.reason === "live-form-limit") {
        return {
          error: getLiveFormLimitMessage(businessContext.business.plan),
        };
      }

      if (result.reason === "invalid-target") {
        return {
          error: "The default service must stay published.",
        };
      }

      return {
        error: "That business could not be found.",
      };
    }

    updateCacheTags(
      uniqueCacheTags([
        ...getServicesCacheTags(businessContext.business.id),
        ...getServiceCacheTags(
          businessContext.business.id,
          result.previousServiceSlug,
        ),
        ...getServiceCacheTags(
          businessContext.business.id,
          result.nextServiceSlug,
        ),
      ]),
    );

    // Defer public-path revalidation — updateTag handles dashboard cache.
    after(() => {
      revalidateServicePaths(result.nextSlug, result.nextServiceSlug);
      revalidateBusinessDefaultInquiryPaths(result.nextSlug);
    });

    if (result.previousServiceSlug !== result.nextServiceSlug) {
      revalidateServicePaths(result.nextSlug, result.previousServiceSlug);
      revalidateBusinessDefaultInquiryPaths(result.nextSlug);

      nextEditorPath = `${getBusinessServicePath(
        result.nextSlug,
        result.nextServiceSlug,
      )}?section=page`;
    }
  } catch (error) {
    console.error("Failed to update business inquiry page settings.", error);

    return {
      error: "We couldn't save the service page right now.",
    };
  }

  if (nextEditorPath) {
    redirect(nextEditorPath);
  }

  return {
    success: "Service page saved.",
  };
}
