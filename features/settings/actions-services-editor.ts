/** Service editor actions: update settings and apply intake presets. */
/**
 * Service catalog server actions: update, preset apply, create, duplicate, default, archive, delete, public toggle, unarchive.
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
  servicePresetSchema,
  serviceSettingsSchema,
} from "@/features/settings/schemas";
import type {
  ServiceActionState,
} from "@/features/settings/types";
import {
  applyServicePreset,
  updateServiceSettings,
} from "@/features/settings/mutations";
import {
  getOperationalBusinessActionContext,
} from "@/lib/db/business-access";
import {
  getBusinessServicePath,
} from "@/features/businesses/routes";

import { updateCacheTags, revalidateServicePaths, revalidateBusinessDefaultInquiryPaths } from "./actions-shared";

export async function updateServiceAction(
  serviceSlug: string,
  _prevState: ServiceActionState,
  formData: FormData,
): Promise<ServiceActionState> {
  const ownerAccess = await getOperationalBusinessActionContext();

  if (!ownerAccess.ok) {
    return {
      error: ownerAccess.error,
    };
  }

  const { user, businessContext } = ownerAccess;

  const validationResult = serviceSettingsSchema.safeParse({
    businessType: formData.get("businessType"),
    inquiryFormConfig: formData.get("inquiryFormConfig"),
  });

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Check the intake form and try again.",
    );
  }

  let nextEditorPath: string | null = null;

  try {
    const result = await updateServiceSettings({
      businessId: businessContext.business.id,
      actorUserId: user.id,
      serviceSlug,
      values: validationResult.data,
    });

    if (!result.ok) {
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
      revalidateServicePaths(result.nextSlug, result.nextServiceSlug);
      revalidateBusinessDefaultInquiryPaths(result.nextSlug);
      nextEditorPath = getBusinessServicePath(
        result.nextSlug,
        result.nextServiceSlug,
      );
    }
  } catch (error) {
    console.error("Failed to update business service settings.", error);

    return {
      error: "We couldn't save the intake form right now.",
    };
  }

  if (nextEditorPath) {
    redirect(nextEditorPath);
  }

  return {
    success: "Intake form saved.",
  };
}

export async function applyServicePresetAction(
  serviceSlug: string,
  _prevState: ServiceActionState,
  formData: FormData,
): Promise<ServiceActionState> {
  const ownerAccess = await getOperationalBusinessActionContext();

  if (!ownerAccess.ok) {
    return {
      error: ownerAccess.error,
    };
  }

  const { user, businessContext } = ownerAccess;

  const validationResult = servicePresetSchema.safeParse({
    businessType: formData.get("businessType"),
  });

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Choose a template and try again.",
    );
  }

  try {
    const result = await applyServicePreset({
      businessId: businessContext.business.id,
      actorUserId: user.id,
      serviceSlug,
      values: validationResult.data,
    });

    if (!result.ok) {
      return {
        error: "That business could not be found.",
      };
    }

    updateCacheTags(
      uniqueCacheTags([
        ...getServicesCacheTags(businessContext.business.id),
        ...getServiceCacheTags(businessContext.business.id, serviceSlug),
      ]),
    );

    return {
      success: "Template defaults applied.",
    };
  } catch (error) {
    console.error("Failed to apply business inquiry preset.", error);

    return {
      error: "We couldn't apply the template right now.",
    };
  }
}

