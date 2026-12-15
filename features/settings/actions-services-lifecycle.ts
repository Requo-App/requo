/** Service lifecycle actions: archive, delete, public toggle, and unarchive. */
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
  serviceTargetSchema,
} from "@/features/settings/schemas";
import type {
  ServiceDangerActionState,
  ServicesActionState,
} from "@/features/settings/types";
import {
  archiveService,
  unarchiveService,
  deleteService,
  setServicePublicState,
} from "@/features/settings/mutations";
import {
  getOperationalBusinessActionContext,
  getOwnerBusinessActionContext,
} from "@/lib/db/business-access";

import { getLiveFormLimitMessage, updateCacheTags, revalidateServicePaths, revalidateBusinessDefaultInquiryPaths } from "./actions-shared";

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

