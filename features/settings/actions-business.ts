/**
 * Business settings server actions: general, quote, email-template, notification (+test push), and agent settings.
 */
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";

import { getValidationActionState } from "@/lib/action-state";
import {
  getBusinessSettingsCacheTags,
  getPublicBusinessProfileCacheTags,
} from "@/lib/cache/business-tags";
import {
  getUserBusinessContextCacheTags,
  getUserMembershipsCacheTags,
} from "@/lib/cache/shell-tags";
import {
  businessAgentSettingsSchema,
  emailTemplateKindSchema,
  getEmailTemplateSettingsSchemaForKind,
  businessGeneralSettingsSchema,
  businessNotificationSettingsSchema,
  businessQuoteSettingsSchema,
} from "@/features/settings/schemas";
import type {
  BusinessAgentSettingsActionState,
  BusinessEmailTemplateActionState,
  BusinessNotificationSettingsActionState,
  BusinessQuoteSettingsActionState,
  BusinessSettingsActionState,
} from "@/features/settings/types";
import {
  updateBusinessAgentSettings,
  updateBusinessEmailTemplateSettings,
  updateBusinessNotificationSettings,
  updateBusinessQuoteSettings,
  updateBusinessSettings,
} from "@/features/settings/mutations";
import {
  getBusinessActionContext,
  getOperationalBusinessActionContext,
  getOwnerBusinessActionContext,
} from "@/lib/db/business-access";
import {
  getBusinessHomePath,
  getBusinessSettingsPath,
} from "@/features/businesses/routes";
import {
  getServicesSettingsForBusiness,
} from "@/features/settings/queries";
import { hasFeatureAccess } from "@/lib/plans/entitlements";

import { updateCacheTags, revalidateServicePaths, revalidateBusinessDefaultInquiryPaths } from "./actions-shared";

export async function updateBusinessSettingsAction(
  _prevState: BusinessSettingsActionState,
  formData: FormData,
): Promise<BusinessSettingsActionState> {
  const ownerAccess = await getOwnerBusinessActionContext();

  if (!ownerAccess.ok) {
    return {
      error: ownerAccess.error,
    };
  }

  const { user, businessContext } = ownerAccess;

  const validationResult = businessGeneralSettingsSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    countryCode: formData.get("countryCode"),
    shortDescription: formData.get("shortDescription"),
    contactEmail: formData.get("contactEmail"),
    website: formData.get("website"),
    defaultCurrency: formData.get("defaultCurrency"),
    defaultEmailSignature: formData.get("defaultEmailSignature"),
    logo: formData.get("logo"),
    removeLogo: formData.get("removeLogo"),
  });

  if (!validationResult.success) {
    return getValidationActionState(validationResult.error, "Check the highlighted settings and try again.");
  }

  let nextSettingsPath: string | null = null;

  try {
    const result = await updateBusinessSettings({
      businessId: businessContext.business.id,
      actorUserId: user.id,
      values: validationResult.data,
    });

    if (!result.ok) {
      if (result.reason === "slug-taken") {
        return {
          error: "Choose a different public slug.",
          fieldErrors: {
            slug: ["This public slug is already in use."],
          },
        };
      }

      return {
        error: "That business could not be found.",
      };
    }

    // Invalidate dashboard-scoped cache tags — fast, no per-path overhead.
    updateCacheTags(getBusinessSettingsCacheTags(businessContext.business.id));

    // Expire the shell membership/context caches so the business switcher
    // picks up the new name/logo on the next refresh. Context tags are
    // slug-keyed, so cover the previous slug too when it changed.
    updateCacheTags(getUserMembershipsCacheTags(user.id));
    updateCacheTags(getUserBusinessContextCacheTags(user.id, result.nextSlug));
    if (result.previousSlug !== result.nextSlug) {
      updateCacheTags(
        getUserBusinessContextCacheTags(user.id, result.previousSlug),
      );
    }

    // Invalidate the public `/businesses/[slug]` profile cache keyed by
    // slug. Cover both old and new slugs when the slug changed so a stale
    // entry under the previous slug doesn't keep serving.
    updateCacheTags(getPublicBusinessProfileCacheTags(result.previousSlug));
    if (result.previousSlug !== result.nextSlug) {
      updateCacheTags(getPublicBusinessProfileCacheTags(result.nextSlug));
    }

    // Slug change requires layout-level revalidation for the new routes.
    if (result.previousSlug !== result.nextSlug) {
      revalidatePath(getBusinessHomePath(result.previousSlug), "layout");
      revalidatePath(getBusinessHomePath(result.nextSlug), "layout");
      nextSettingsPath = getBusinessSettingsPath(result.nextSlug, "general");
    }

    // Defer public-path revalidation — these are rarely visited immediately
    // after saving settings and should not block the action response.
    after(async () => {
      revalidatePath(`/inquire/${result.previousSlug}`);
      revalidatePath(`/inquire/${result.nextSlug}`);
      revalidateBusinessDefaultInquiryPaths(result.previousSlug);
      revalidateBusinessDefaultInquiryPaths(result.nextSlug);

      const servicesSettings =
        await getServicesSettingsForBusiness(
          businessContext.business.id,
        );

      if (servicesSettings) {
        for (const service of servicesSettings.services) {
          revalidateServicePaths(result.previousSlug, service.slug);
          revalidateServicePaths(result.nextSlug, service.slug);
        }
      }
    });
  } catch (error) {
    console.error("Failed to update business settings.", error);

    return {
      error: "We couldn't save those settings right now.",
    };
  }

  if (nextSettingsPath) {
    redirect(nextSettingsPath);
  }

  return {
    success: "Business settings saved.",
  };
}

export async function updateBusinessNotificationSettingsAction(
  _prevState: BusinessNotificationSettingsActionState,
  formData: FormData,
): Promise<BusinessNotificationSettingsActionState> {
  const ownerAccess = await getOperationalBusinessActionContext();

  if (!ownerAccess.ok) {
    return {
      error: ownerAccess.error,
    };
  }

  const { user, businessContext } = ownerAccess;
  const validationResult = businessNotificationSettingsSchema.safeParse({
    notifyInAppOnNewInquiry: formData.get("notifyInAppOnNewInquiry") === "on",
    notifyInAppOnQuoteSent: formData.get("notifyInAppOnQuoteSent") === "on",
    notifyInAppOnQuoteResponse: formData.get("notifyInAppOnQuoteResponse") === "on",
    notifyInAppOnMemberInviteResponse: formData.get("notifyInAppOnMemberInviteResponse") === "on",
    notifyPushOnNewInquiry: formData.get("notifyPushOnNewInquiry") === "on",
    notifyPushOnQuoteSent: formData.get("notifyPushOnQuoteSent") === "on",
    notifyPushOnQuoteResponse: formData.get("notifyPushOnQuoteResponse") === "on",
    notifyPushOnMemberInviteResponse: formData.get("notifyPushOnMemberInviteResponse") === "on",
    notifyInAppOnFollowUpReminder: formData.get("notifyInAppOnFollowUpReminder") === "on",
    notifyInAppOnQuoteExpiring: formData.get("notifyInAppOnQuoteExpiring") === "on",
  });

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Check the notification settings and try again.",
    );
  }

  try {
    const result = await updateBusinessNotificationSettings({
      businessId: businessContext.business.id,
      actorUserId: user.id,
      values: validationResult.data,
    });

    if (!result.ok) {
      return {
        error: "That business could not be found.",
      };
    }

    updateCacheTags(getBusinessSettingsCacheTags(businessContext.business.id));
  } catch (error) {
    console.error("Failed to update business notification settings.", error);

    return {
      error: "We couldn't save the notification settings right now.",
    };
  }

  return {
    success: "Notification settings saved.",
  };
}

export async function updateBusinessAgentSettingsAction(
  businessSlug: string,
  _prevState: BusinessAgentSettingsActionState,
  formData: FormData,
): Promise<BusinessAgentSettingsActionState> {
  // The business comes from the route slug, never from the active-business
  // cookie: the cookie is rewritten on every navigation, so a form rendered
  // for one business could otherwise save onto another.
  const ownerAccess = await getBusinessActionContext({
    businessSlug,
    minimumRole: "manager",
    requireActiveBusiness: true,
    unauthorizedMessage: "Only an owner or manager can do that.",
  });

  if (!ownerAccess.ok) {
    return {
      error: ownerAccess.error,
    };
  }

  const { user, businessContext } = ownerAccess;

  if (
    !hasFeatureAccess(businessContext.business.plan, "agent")
  ) {
    return {
      error: "Your plan does not include the Agent. Upgrade to enable it.",
    };
  }

  const validationResult = businessAgentSettingsSchema.safeParse({
    agentEnabled: formData.get("agentEnabled") === "on",
    tone: formData.get("tone"),
    agentInstructions: formData.get("agentInstructions"),
  });

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Check the Agent settings and try again.",
    );
  }

  try {
    const result = await updateBusinessAgentSettings({
      businessId: businessContext.business.id,
      actorUserId: user.id,
      values: validationResult.data,
    });

    if (!result.ok) {
      return {
        error: "That business could not be found.",
      };
    }

    updateCacheTags(getBusinessSettingsCacheTags(businessContext.business.id));

    revalidatePath(`/b/${businessContext.business.slug}/chat`);
  } catch (error) {
    console.error("Failed to update Agent settings.", error);

    return {
      error: "We couldn't save the Agent settings right now.",
    };
  }

  return {
    success: "Agent settings saved.",
  };
}

export async function sendTestPushNotificationAction(): Promise<{
  success?: string;
  error?: string;
}> {
  const ownerAccess = await getOperationalBusinessActionContext();

  if (!ownerAccess.ok) {
    return {
      error: ownerAccess.error,
    };
  }

  const { user, businessContext } = ownerAccess;

  try {
    const { sendTestPushToUserForBusiness } = await import("@/lib/push/send");
    const deliveredCount = await sendTestPushToUserForBusiness({
      businessId: businessContext.business.id,
      userId: user.id,
      businessName: businessContext.business.name,
    });

    if (deliveredCount === 0) {
      return {
        error:
          "No push-enabled browsers found. Enable push on this browser first.",
      };
    }

    return {
      success:
        deliveredCount === 1
          ? "Test notification sent. Check this browser."
          : `Test notification sent to ${deliveredCount} browsers.`,
    };
  } catch (error) {
    console.error("Failed to send test push notification.", error);

    return {
      error: "We couldn't send the test notification right now.",
    };
  }
}

export async function updateBusinessQuoteSettingsAction(
  _prevState: BusinessQuoteSettingsActionState,
  formData: FormData,
): Promise<BusinessQuoteSettingsActionState> {
  const ownerAccess = await getOperationalBusinessActionContext();

  if (!ownerAccess.ok) {
    return {
      error: ownerAccess.error,
    };
  }

  const { user, businessContext } = ownerAccess;
  const validationResult = businessQuoteSettingsSchema.safeParse({
    defaultQuoteNotes: formData.get("defaultQuoteNotes"),
    defaultQuoteTerms: formData.get("defaultQuoteTerms"),
    defaultQuoteValidityDays: formData.get("defaultQuoteValidityDays"),
    sendInquiryAckEmail: formData.get("sendInquiryAckEmail"),
    autoDraftQuoteOnQualify: formData.get("autoDraftQuoteOnQualify"),
    autoArchiveStaleInquiries: formData.get("autoArchiveStaleInquiries"),
    autoArchiveStaleInquiryDays: formData.get("autoArchiveStaleInquiryDays"),
    autoFollowUpOnQuoteViewed: formData.get("autoFollowUpOnQuoteViewed"),
    quoteViewedFollowUpDelayDays: formData.get("quoteViewedFollowUpDelayDays"),
  });

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Check the quote settings and try again.",
    );
  }

  try {
    const result = await updateBusinessQuoteSettings({
      businessId: businessContext.business.id,
      actorUserId: user.id,
      values: validationResult.data,
    });

    if (!result.ok) {
      return {
        error: "That business could not be found.",
      };
    }

    updateCacheTags(getBusinessSettingsCacheTags(businessContext.business.id));

    return {
      success: "Quote settings saved.",
    };
  } catch (error) {
    console.error("Failed to update business quote settings.", error);

    return {
      error: "We couldn't save the quote settings right now.",
    };
  }
}

export async function updateBusinessEmailTemplateSettingsAction(
  _prevState: BusinessEmailTemplateActionState,
  formData: FormData,
): Promise<BusinessEmailTemplateActionState> {
  const ownerAccess = await getOperationalBusinessActionContext();

  if (!ownerAccess.ok) {
    return {
      error: ownerAccess.error,
    };
  }

  const { user, businessContext } = ownerAccess;
  const kindParsed = emailTemplateKindSchema.safeParse(
    formData.get("templateKind") ?? "quote",
  );
  const templateKind = kindParsed.success ? kindParsed.data : "quote";
  const rawBlocks = formData.get("blocks");
  let parsedBlocks: unknown = [];
  if (typeof rawBlocks === "string" && rawBlocks.trim()) {
    try {
      parsedBlocks = JSON.parse(rawBlocks);
    } catch {
      return {
        error: "Check the email template settings and try again.",
        fieldErrors: { blocks: ["Email blocks are invalid."] },
      };
    }
  }
  const schema = getEmailTemplateSettingsSchemaForKind(templateKind);
  const validationResult = schema.safeParse({
    subject: formData.get("subject"),
    blocks: parsedBlocks,
  });

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Check the email template settings and try again.",
    );
  }

  try {
    const result = await updateBusinessEmailTemplateSettings({
      businessId: businessContext.business.id,
      actorUserId: user.id,
      values: validationResult.data,
      templateKind,
    });

    if (!result.ok) {
      return {
        error: "That business could not be found.",
      };
    }

    updateCacheTags(getBusinessSettingsCacheTags(businessContext.business.id));

    return {
      success: "Email template saved.",
    };
  } catch (error) {
    console.error("Failed to update business email template settings.", error);

    return {
      error: "We couldn't save the email template right now.",
    };
  }
}
