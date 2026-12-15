"use server";

/** Manual inquiry creation action (dashboard, plan-gated attachments). */

import { redirect } from "next/navigation";

import { getValidationActionState } from "@/lib/action-state";
import {
  updateCacheTags,
} from "@/lib/cache/business-tags";
import {
  getMemberBusinessActionContext,
} from "@/lib/db/business-access";
import { getEffectivePlanForBusiness } from "@/lib/billing/subscription-service";
import {
  createManualInquirySubmission,
} from "@/features/inquiries/mutations";
import { getCriticalIntakeFieldLabelsForBusiness } from "@/features/businesses/intake-bindings";
import {
  getInquiryEditorServiceForBusiness,
} from "@/features/inquiries/queries";
import {
  inquiryFormSelectionSchema,
  validateManualQuickInquirySubmission,
} from "@/features/inquiries/schemas";
import { requireCriticalInquiryFields } from "@/features/inquiries/form-config";
import { getBusinessInquiryPath } from "@/features/businesses/routes";
import type {
  ManualInquiryActionState,
} from "@/features/inquiries/types";
import {
  getPublicInquiryAttachmentMaxBytes,
  resolveInquiryFormConfigForPlan,
} from "@/features/inquiries/plan-rules";

import {
  getInquiryMutationCacheTags,
  resolveSubmittedAttachment,
} from "./actions-shared";
export async function createManualInquiryAction(
  _prevState: ManualInquiryActionState,
  formData: FormData,
): Promise<ManualInquiryActionState> {
  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return {
      error: memberAccess.error,
    };
  }

  const { user, businessContext } = memberAccess;
  const formSelectionResult = inquiryFormSelectionSchema.safeParse({
    serviceSlug: formData.get("serviceSlug"),
  });

  if (!formSelectionResult.success) {
    return getValidationActionState(
      formSelectionResult.error,
      "Choose a service.",
    );
  }

  const selectedService = await getInquiryEditorServiceForBusiness({
    businessId: businessContext.business.id,
    serviceSlug: formSelectionResult.data.serviceSlug,
  });

  if (!selectedService) {
    return {
      error: "That service is unavailable.",
      fieldErrors: {
        serviceSlug: ["Choose an active service."],
      },
    };
  }

  const effectiveFormConfig = requireCriticalInquiryFields(
    resolveInquiryFormConfigForPlan(
      selectedService.inquiryFormConfig,
      businessContext.business.plan,
    ),
    await getCriticalIntakeFieldLabelsForBusiness({
      businessId: businessContext.business.id,
      businessType: businessContext.business.businessType,
    }),
  );
  const validationResult = validateManualQuickInquirySubmission(
    effectiveFormConfig,
    formData,
  );

  if (!validationResult.success) {
    return getValidationActionState(
      validationResult.error,
      "Check the highlighted fields and try again.",
    );
  }

  const plan = await getEffectivePlanForBusiness(businessContext.business.id);
  const attachmentResolution = resolveSubmittedAttachment({
    businessId: businessContext.business.id,
    submission: validationResult.data,
    maxBytes: getPublicInquiryAttachmentMaxBytes(plan),
  });

  if (!attachmentResolution.ok) {
    return {
      error: attachmentResolution.error,
      fieldErrors: {
        attachment: [attachmentResolution.error],
      },
    };
  }

  let inquiryPath: string | null = null;

  try {
    const createdInquiry = await createManualInquirySubmission({
      business: {
        id: businessContext.business.id,
        name: businessContext.business.name,
        slug: businessContext.business.slug,
        form: {
          id: selectedService.id,
          name: selectedService.name,
          slug: selectedService.slug,
          businessType: selectedService.businessType,
          isDefault: selectedService.isDefault,
          publicInquiryEnabled: selectedService.publicInquiryEnabled,
        },
      },
      submission: attachmentResolution.submission,
      actorUserId: user.id,
    });

    updateCacheTags(
      getInquiryMutationCacheTags(
        businessContext.business.id,
        createdInquiry.inquiryId,
      ),
    );

    inquiryPath = getBusinessInquiryPath(
      businessContext.business.slug,
      createdInquiry.inquiryId,
    );
  } catch (error) {
    console.error("Failed to create manual inquiry.", error);

    return {
      error: "We couldn't create that inquiry right now.",
    };
  }

  if (inquiryPath) {
    redirect(inquiryPath);
  }

  return {
    error: "We couldn't create that inquiry right now.",
  };
}

