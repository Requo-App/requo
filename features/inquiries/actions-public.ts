"use server";

/** Public inquiry submission action (rate-limited, attachment-token bound). */

import { redirect } from "next/navigation";
import { after } from "next/server";

import { getValidationActionState } from "@/lib/action-state";
import {
  getServicesCacheTags,
  updateCacheTags,
} from "@/lib/cache/business-tags";
import { getEffectivePlanForBusiness } from "@/lib/billing/subscription-service";
import { assertPublicActionRateLimit } from "@/lib/rate-limit/redis-rate-limiter";
import {
  createPublicInquirySubmission,
} from "@/features/inquiries/mutations";
import { getCriticalIntakeFieldLabelsForBusiness } from "@/features/businesses/intake-bindings";
import {
  getPublicInquiryBusinessByServiceSlug,
  getPublicInquiryBusinessBySlug,
} from "@/features/inquiries/queries";
import {
  validatePublicInquirySubmission,
} from "@/features/inquiries/schemas";
import { requireCriticalInquiryFields } from "@/features/inquiries/form-config";
import type {
  PublicInquiryFormState,
} from "@/features/inquiries/types";
import {
  getPublicInquiryAttachmentMaxBytes,
  resolveInquiryFormConfigForPlan,
} from "@/features/inquiries/plan-rules";
import { sendPushInquiryReceivedEvent } from "@/lib/inngest/send";

import {
  getInquiryMutationCacheTags,
  getSubmittedPublicInquiryUrl,
  getTextValue,
  publicInquirySubmitRateLimit,
  resolveSubmittedAttachment,
} from "./actions-shared";
export async function submitPublicInquiryAction(
  slug: string,
  serviceSlug: string | null,
  _prevState: PublicInquiryFormState,
  formData: FormData,
): Promise<PublicInquiryFormState> {
  const honeypotValue = getTextValue(formData, "company_fax_number")?.trim();

  const business = serviceSlug
    ? await getPublicInquiryBusinessByServiceSlug({
        businessSlug: slug,
        serviceSlug,
      })
    : await getPublicInquiryBusinessBySlug(slug);

  if (!business) {
    return {
      error: "This inquiry page is unavailable right now.",
    };
  }

  if (honeypotValue) {
    redirect(getSubmittedPublicInquiryUrl(business));
  }

  const allowed = await assertPublicActionRateLimit({
    action: "public-inquiry-submit",
    scope: `${business.id}:${business.form.id}`,
    ...publicInquirySubmitRateLimit,
  });

  if (!allowed) {
    return {
      error: "Too many inquiry attempts. Please wait a few minutes before trying again.",
    };
  }

  const plan = await getEffectivePlanForBusiness(business.id);

  const effectiveFormConfig = requireCriticalInquiryFields(
    resolveInquiryFormConfigForPlan(business.inquiryFormConfig, plan),
    await getCriticalIntakeFieldLabelsForBusiness({
      businessId: business.id,
      businessType: business.businessType,
    }),
  );
  const validationResult = validatePublicInquirySubmission(
    effectiveFormConfig,
    formData,
  );

  if (!validationResult.success) {
    return getValidationActionState(validationResult.error, "Check the highlighted fields and try again.");
  }

  const attachmentResolution = resolveSubmittedAttachment({
    businessId: business.id,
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

  try {
    const createdInquiry = await createPublicInquirySubmission({
      business,
      submission: attachmentResolution.submission,
    });

    updateCacheTags([
      ...getInquiryMutationCacheTags(business.id, createdInquiry.inquiryId),
      ...getServicesCacheTags(business.id),
    ]);

    after(async () => {
      await sendPushInquiryReceivedEvent({
        businessId: business.id,
        inquiryId: createdInquiry.inquiryId,
        businessSlug: slug,
        customerName: validationResult.data.customerName,
      }).catch((error) => {
        console.error("Failed to queue push notification for new inquiry.", error);
      });
    });

  } catch (error) {
    console.error("Failed to submit public inquiry.", error);

    return {
      error: "We couldn't submit your inquiry right now. Please try again.",
    };
  }

  redirect(getSubmittedPublicInquiryUrl(business));
}

