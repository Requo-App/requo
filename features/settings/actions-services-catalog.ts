/** Service catalog actions: create, duplicate, and set-default. */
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
  serviceCreateSchema,
  serviceTargetSchema,
} from "@/features/settings/schemas";
import type {
  ServicesActionState,
} from "@/features/settings/types";
import {
  createService,
  duplicateService,
  setDefaultService,
} from "@/features/settings/mutations";
import {
  getOperationalBusinessActionContext,
} from "@/lib/db/business-access";
import {
  getBusinessServicePath,
} from "@/features/businesses/routes";

import { getLiveFormLimitMessage, updateCacheTags, revalidateServicePaths, revalidateBusinessDefaultInquiryPaths } from "./actions-shared";

export async function createServiceAction(
  _prevState: ServicesActionState,
  formData: FormData,
): Promise<ServicesActionState> {
  const ownerAccess = await getOperationalBusinessActionContext();

  if (!ownerAccess.ok) {
    return {
      error: ownerAccess.error,
    };
  }

  const { user, businessContext } = ownerAccess;
  const validationResult = serviceCreateSchema.safeParse({
    name: formData.get("name"),
  });

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Check the service details and try again.",
    );
  }

  let editorPath: string | null = null;

  try {
    const result = await createService({
      businessId: businessContext.business.id,
      actorUserId: user.id,
      values: {
        ...validationResult.data,
        // A service belongs to the business, so new services inherit the
        // business's starter template instead of asking for a business type.
        businessType: businessContext.business.businessType,
      },
    });

    if (!result.ok) {
      if (result.reason === "live-form-limit") {
        return {
          error: getLiveFormLimitMessage(businessContext.business.plan),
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
          result.serviceSlug,
        ),
      ]),
    );
    after(() => {
      revalidateServicePaths(result.businessSlug, result.serviceSlug);
      revalidateBusinessDefaultInquiryPaths(result.businessSlug);
    });
    editorPath = getBusinessServicePath(
      result.businessSlug,
      result.serviceSlug,
    );
  } catch (error) {
    console.error("Failed to create service.", error);

    return {
      error: "We couldn't create the service right now.",
    };
  }

  if (editorPath) {
    redirect(editorPath);
  }

  return {
    error: "We couldn't create the service right now.",
  };
}

export async function duplicateServiceAction(
  _prevState: ServicesActionState,
  formData: FormData,
): Promise<ServicesActionState> {
  const ownerAccess = await getOperationalBusinessActionContext();

  if (!ownerAccess.ok) {
    return {
      error: ownerAccess.error,
    };
  }

  const { user, businessContext } = ownerAccess;
  const validationResult = serviceTargetSchema.safeParse({
    targetServiceId: formData.get("targetServiceId"),
  });

  if (!validationResult.success) {
    return getValidationActionState(validationResult.error, "Choose a service and try again.");
  }

  let editorPath: string | null = null;

  try {
    const result = await duplicateService({
      businessId: businessContext.business.id,
      actorUserId: user.id,
      targetServiceId: validationResult.data.targetServiceId,
    });

    if (!result.ok) {
      if (result.reason === "live-form-limit") {
        return {
          error: getLiveFormLimitMessage(businessContext.business.plan),
        };
      }

      return {
        error: "That service could not be found.",
      };
    }

    updateCacheTags(
      uniqueCacheTags([
        ...getServicesCacheTags(businessContext.business.id),
        ...getServiceCacheTags(
          businessContext.business.id,
          result.serviceSlug,
        ),
      ]),
    );
    after(() => {
      revalidateServicePaths(result.businessSlug, result.serviceSlug);
      revalidateBusinessDefaultInquiryPaths(result.businessSlug);
    });
    editorPath = getBusinessServicePath(
      result.businessSlug,
      result.serviceSlug,
    );
  } catch (error) {
    console.error("Failed to duplicate service.", error);

    return {
      error: "We couldn't duplicate the service right now.",
    };
  }

  if (editorPath) {
    redirect(editorPath);
  }

  return {
    error: "We couldn't duplicate the service right now.",
  };
}

export async function setDefaultServiceAction(
  _prevState: ServicesActionState,
  formData: FormData,
): Promise<ServicesActionState> {
  const ownerAccess = await getOperationalBusinessActionContext();

  if (!ownerAccess.ok) {
    return {
      error: ownerAccess.error,
    };
  }

  const { user, businessContext } = ownerAccess;
  const validationResult = serviceTargetSchema.safeParse({
    targetServiceId: formData.get("targetServiceId"),
  });

  if (!validationResult.success) {
    return getValidationActionState(validationResult.error, "Choose a service and try again.");
  }

  try {
    const result = await setDefaultService({
      businessId: businessContext.business.id,
      actorUserId: user.id,
      targetServiceId: validationResult.data.targetServiceId,
    });

    if (!result.ok) {
      if (result.reason === "invalid-target") {
        return {
          error: "Publish the service before making it the default.",
        };
      }

      return {
        error: "That service could not be found.",
      };
    }

    updateCacheTags(
      uniqueCacheTags([
        ...getServicesCacheTags(businessContext.business.id),
        ...getServiceCacheTags(
          businessContext.business.id,
          result.serviceSlug,
        ),
      ]),
    );
    after(() => {
      revalidateServicePaths(result.businessSlug, result.serviceSlug);
      revalidateBusinessDefaultInquiryPaths(result.businessSlug);
    });

    return {
      success: "Default service updated.",
    };
  } catch (error) {
    console.error("Failed to set default service.", error);

    return {
      error: "We couldn't change the default service right now.",
    };
  }
}

