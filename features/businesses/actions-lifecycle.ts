/** Business lifecycle actions: archive, unarchive, restore, permanent delete. */
"use server";

import { getBusinessActionContext } from "@/lib/db/business-access";
import {
  archiveBusiness,
  deleteBusinessPermanently,
  restoreBusiness,
  unarchiveBusiness,
} from "@/features/businesses/mutations";
import type {
  BusinessRecordActionState,
} from "@/features/businesses/types";
import {
  clearActiveBusinessCookieIfNeeded,
  initialBusinessRecordState,
  isMismatchedLifecycleTarget,
  mismatchedLifecycleResponse,
  revalidateBusinessLifecyclePaths,
  updateBusinessCacheTags,
  updatePublicBusinessProfileCacheTags,
  updateUserBusinessMembershipCacheTags,
} from "./actions-shared";

export async function archiveBusinessAction(
  businessId: string,
  businessSlug: string,
  _prevState: BusinessRecordActionState = initialBusinessRecordState,
  _formData: FormData,
): Promise<BusinessRecordActionState> {
  void _prevState;
  void _formData;

  const ownerAccess = await getBusinessActionContext({
    businessSlug,
    minimumRole: "owner",
    unauthorizedMessage: "Only the business owner can do that.",
  });

  if (!ownerAccess.ok) {
    return {
      error: ownerAccess.error,
    };
  }

  return archiveScopedBusiness(
    ownerAccess.user.id,
    ownerAccess.businessContext.business.id,
    businessSlug,
  );
}

async function archiveScopedBusiness(
  actorUserId: string,
  scopedBusinessId: string,
  businessSlug: string,
): Promise<BusinessRecordActionState> {
  try {
    const result = await archiveBusiness({
      businessId: scopedBusinessId,
      actorUserId,
    });

    if (!result.ok) {
      if (result.reason === "trash-required") {
        return {
          error: "Restore this business from trash before archiving it again.",
        };
      }

      if (result.reason === "already-archived") {
        return {
          success: "Business archived.",
        };
      }

      return {
        error: "That business could not be found.",
      };
    }

    await clearActiveBusinessCookieIfNeeded(businessSlug);
    updateBusinessCacheTags(scopedBusinessId);
    updatePublicBusinessProfileCacheTags(result.businessSlug);
    revalidateBusinessLifecyclePaths({
      businessSlug: result.businessSlug,
    });

    return {
      success: "Business archived.",
    };
  } catch (error) {
    console.error("Failed to archive business.", error);

    return {
      error: "We couldn't archive the business right now.",
    };
  }
}

export async function unarchiveBusinessAction(
  businessId: string,
  businessSlug: string,
  _prevState: BusinessRecordActionState = initialBusinessRecordState,
  _formData: FormData,
): Promise<BusinessRecordActionState> {
  void _prevState;
  void _formData;

  const ownerAccess = await getBusinessActionContext({
    businessSlug,
    minimumRole: "owner",
    unauthorizedMessage: "Only the business owner can do that.",
  });

  if (!ownerAccess.ok) {
    return {
      error: ownerAccess.error,
    };
  }

  if (
    isMismatchedLifecycleTarget(
      businessId,
      ownerAccess.businessContext.business.id,
    )
  ) {
    return mismatchedLifecycleResponse();
  }

  try {
    const result = await unarchiveBusiness({
      businessId: ownerAccess.businessContext.business.id,
      actorUserId: ownerAccess.user.id,
    });

    if (!result.ok) {
      if (result.reason === "already-active") {
        return {
          success: "Business restored to active.",
        };
      }

      if (result.reason === "trash-required") {
        return {
          error: "Use restore to bring this business back from trash.",
        };
      }

      return {
        error: "That business could not be found.",
      };
    }

    updateBusinessCacheTags(ownerAccess.businessContext.business.id);
    updatePublicBusinessProfileCacheTags(result.businessSlug);
    revalidateBusinessLifecyclePaths({
      businessSlug: result.businessSlug,
    });

    return {
      success: "Business restored to active.",
    };
  } catch (error) {
    console.error("Failed to restore archived business.", error);

    return {
      error: "We couldn't restore the business right now.",
    };
  }
}

export async function restoreBusinessAction(
  businessId: string,
  businessSlug: string,
  _prevState: BusinessRecordActionState = initialBusinessRecordState,
  _formData: FormData,
): Promise<BusinessRecordActionState> {
  void _prevState;
  void _formData;

  const ownerAccess = await getBusinessActionContext({
    businessSlug,
    minimumRole: "owner",
    unauthorizedMessage: "Only the business owner can do that.",
  });

  if (!ownerAccess.ok) {
    return {
      error: ownerAccess.error,
    };
  }

  if (
    isMismatchedLifecycleTarget(
      businessId,
      ownerAccess.businessContext.business.id,
    )
  ) {
    return mismatchedLifecycleResponse();
  }

  try {
    const result = await restoreBusiness({
      businessId: ownerAccess.businessContext.business.id,
      actorUserId: ownerAccess.user.id,
    });

    if (!result.ok) {
      if (result.reason === "already-active") {
        return {
          success: "Business restored.",
        };
      }

      return {
        error: "That business could not be found.",
      };
    }

    updateBusinessCacheTags(ownerAccess.businessContext.business.id);
    updatePublicBusinessProfileCacheTags(result.businessSlug);
    revalidateBusinessLifecyclePaths({
      businessSlug: result.businessSlug,
    });

    return {
      success: "Business restored.",
    };
  } catch (error) {
    console.error("Failed to restore business from trash.", error);

    return {
      error: "We couldn't restore the business right now.",
    };
  }
}

export async function deleteBusinessPermanentlyAction(
  businessId: string,
  businessSlug: string,
  _prevState: BusinessRecordActionState = initialBusinessRecordState,
  formData: FormData,
): Promise<BusinessRecordActionState> {
  void _prevState;

  const ownerAccess = await getBusinessActionContext({
    businessSlug,
    minimumRole: "owner",
    unauthorizedMessage: "Only the business owner can do that.",
  });

  if (!ownerAccess.ok) {
    return { error: ownerAccess.error };
  }

  if (
    isMismatchedLifecycleTarget(
      businessId,
      ownerAccess.businessContext.business.id,
    )
  ) {
    return mismatchedLifecycleResponse();
  }

  const confirmation =
    typeof formData.get("confirmation") === "string"
      ? (formData.get("confirmation") as string)
      : "";

  if (!confirmation.trim()) {
    return {
      error: "Type the business name to confirm deletion.",
      fieldErrors: { confirmation: ["Type the business name to confirm."] },
    };
  }

  try {
    const result = await deleteBusinessPermanently({
      businessId: ownerAccess.businessContext.business.id,
      actorUserId: ownerAccess.user.id,
      confirmation,
    });

    if (!result.ok) {
      if (result.reason === "confirmation-mismatch") {
        return {
          error: "Type the exact business name to confirm deletion.",
          fieldErrors: {
            confirmation: ["This does not match the business name."],
          },
        };
      }

      return { error: "That business could not be found." };
    }

    await clearActiveBusinessCookieIfNeeded(businessSlug);
    updateUserBusinessMembershipCacheTags({
      userId: ownerAccess.user.id,
      businessSlug,
    });

    return { success: "Business permanently deleted." };
  } catch (error) {
    console.error("Failed to permanently delete business.", error);
    return { error: "We couldn't delete the business right now." };
  }
}

