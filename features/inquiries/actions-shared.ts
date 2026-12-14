/** Shared helpers for inquiry server actions: form values, attachment resolution, cache tags, public-submit plumbing. */

import {
  getBusinessInquiryDetailCacheTags,
  getBusinessInquiryListCacheTags,
  uniqueCacheTags,
} from "@/lib/cache/business-tags";
import {
  validatePublicInquiryAttachmentUpload,
} from "@/features/inquiries/attachments";
import { verifyInquiryAttachmentUploadToken } from "@/features/inquiries/attachment-tokens";
import {
  type PublicInquirySubmissionInput,
} from "@/features/inquiries/schemas";
import { publicInquiryRateLimit } from "@/features/inquiries/rate-limits";
import { getBusinessPublicInquiryUrl } from "@/features/settings/utils";

export function getTextValue(formData: FormData, key: string) {
  const value = formData.get(key);

  return typeof value === "string" ? value : null;
}

/**
 * Resolves the uploaded attachment for an intake action.
 *
 * The file was uploaded straight to storage before the form was submitted,
 * so the action validates the storage path against the business and the
 * plan before the mutation confirms the object really exists.
 */
export function resolveSubmittedAttachment({
  businessId,
  submission,
  maxBytes,
}: {
  businessId: string;
  submission: PublicInquirySubmissionInput;
  maxBytes: number;
}):
  | {
      ok: true;
      submission: PublicInquirySubmissionInput;
    }
  | { ok: false; error: string } {
  if (!submission.attachment) {
    return { ok: true, submission };
  }

  // The token is what binds the upload to this business. A token for
  // another business, a tampered token, or an expired one is refused.
  const payload = verifyInquiryAttachmentUploadToken(submission.attachment);

  if (!payload) {
    return {
      ok: false,
      error: "That file could not be used. Upload it again.",
    };
  }

  if (payload.businessId !== businessId) {
    return {
      ok: false,
      error: "That file could not be used. Upload it again.",
    };
  }

  const resolution = validatePublicInquiryAttachmentUpload({
    fileName: payload.fileName,
    fileSize: payload.size,
    maxBytes,
  });

  if (!resolution.ok) {
    return { ok: false, error: resolution.error };
  }

  return {
    ok: true,
    submission: {
      ...submission,
      attachmentUpload: {
        ...resolution.attachment,
        storagePath: payload.storagePath,
      },
      maxAttachmentBytes: maxBytes,
    },
  };
}

export function getInquiryMutationCacheTags(businessId: string, inquiryId: string) {
  return uniqueCacheTags([
    ...getBusinessInquiryListCacheTags(businessId),
    ...getBusinessInquiryDetailCacheTags(businessId, inquiryId),
  ]);
}

export const publicInquirySubmitRateLimit = publicInquiryRateLimit;

export function getSubmittedPublicInquiryUrl(business: {
  slug: string;
  form: { isDefault: boolean; slug: string };
}) {
  const pagePath = getBusinessPublicInquiryUrl(
    business.slug,
    business.form.isDefault ? undefined : business.form.slug,
  );

  return `${pagePath}?submitted=1`;
}

