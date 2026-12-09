/**
 * Service catalog server actions: update, preset apply, create, duplicate, default, archive, delete, public toggle, unarchive.
 */
"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";

import { getValidationActionState } from "@/lib/action-state";
import { getSafeInternalRedirectPath } from "@/lib/actions/run-record-action";
import {
  getServiceCacheTags,
  getServicesCacheTags,
  uniqueCacheTags,
} from "@/lib/cache/business-tags";
import {
  serviceCreateSchema,
  servicePresetSchema,
  serviceSettingsSchema,
  serviceTargetSchema,
} from "@/features/settings/schemas";
import type {
  ServiceActionState,
  ServiceDangerActionState,
  ServicesActionState,
} from "@/features/settings/types";
import {
  archiveService,
  unarchiveService,
  createService,
  deleteService,
  duplicateService,
  setServicePublicState,
  applyServicePreset,
  setDefaultService,
  updateServiceSettings,
} from "@/features/settings/mutations";
import {
  getOperationalBusinessActionContext,
  getOwnerBusinessActionContext,
} from "@/lib/db/business-access";
import {
  getBusinessServicePath,
} from "@/features/businesses/routes";

import { getLiveFormLimitMessage, updateCacheTags, revalidateServicePaths, revalidateBusinessDefaultInquiryPaths } from "./actions-shared";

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

export async function archiveServiceFromDetailAction(
  _prevState: ServiceDangerActionState,
  formData: FormData,
): Promise<ServiceDangerActionState> {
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
    return {
      error: "That service could not be found.",
    };
  }

  try {
    const result = await archiveService({
      businessId: businessContext.business.id,
      actorUserId: user.id,
      targetServiceId: validationResult.data.targetServiceId,
    });

    if (!result.ok) {
      if (result.reason === "invalid-target") {
        return {
          error: "Set another service as default before archiving this one.",
        };
      }

      if (result.reason === "last-active") {
        return {
          error: "Keep at least one active service.",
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
      success: "Service archived.",
    };
  } catch (error) {
    console.error("Failed to archive service.", error);

    return {
      error: "We couldn't archive the service right now.",
    };
  }
}

export async function deleteServiceAction(
  _prevState: ServiceDangerActionState,
  formData: FormData,
): Promise<ServiceDangerActionState> {
  const ownerAccess = await getOperationalBusinessActionContext();
  const redirectHref = getSafeInternalRedirectPath(
    formData.get("redirectHref") as string | null,
  );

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
    return {
      error: "That service could not be found.",
    };
  }

  try {
    const result = await deleteService({
      businessId: businessContext.business.id,
      actorUserId: user.id,
      targetServiceId: validationResult.data.targetServiceId,
    });

    if (!result.ok) {
      if (result.reason === "has-inquiries") {
        return {
          error:
            "This service still has inquiries. Archive the service instead, or delete all linked inquiries first.",
        };
      }

      if (result.reason === "has-analytics") {
        return {
          error:
            "This service still has page-view analytics. Archive the service instead to keep its history.",
        };
      }

      if (result.reason === "last-active") {
        return {
          error:
            "This is the last active service. Create another service before deleting this one.",
        };
      }

      if (result.reason === "invalid-target") {
        return {
          error: "Publish another service before deleting the default service.",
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
  } catch (error) {
    console.error("Failed to delete service.", error);

    return {
      error: "We couldn't delete the service right now.",
    };
  }

  if (redirectHref) {
    redirect(redirectHref);
  }

  return {
    success: "Service deleted.",
  };
}

export async function toggleServicePublicAction(
  _prevState: ServicesActionState,
  formData: FormData,
): Promise<ServicesActionState> {
  const ownerAccess = await getOwnerBusinessActionContext();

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

  const publicInquiryEnabled = formData.get("publicInquiryEnabled") === "true";

  try {
    const result = await setServicePublicState({
      businessId: businessContext.business.id,
      actorUserId: user.id,
      targetServiceId: validationResult.data.targetServiceId,
      publicInquiryEnabled,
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

    return {
      success: publicInquiryEnabled
        ? "Service published."
        : "Service unpublished.",
    };
  } catch (error) {
    console.error("Failed to toggle public service state.", error);

    return {
      error: "We couldn't update service availability right now.",
    };
  }
}

export async function unarchiveServiceAction(
  _prevState: ServiceDangerActionState,
  formData: FormData,
): Promise<ServiceDangerActionState> {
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
    const result = await unarchiveService({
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

    return {
      success: "Service restored.",
    };
  } catch (error) {
    console.error("Failed to unarchive service.", error);

    return {
      error: "We couldn't unarchive the service right now.",
    };
  }
}
