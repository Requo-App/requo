/**
 * Public service-page settings update.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq, isNull, ne } from "drizzle-orm";

import {
  getNormalizedInquiryFormConfig,
} from "@/features/inquiries/form-config";
import {
  createInquiryPageBusinessContact,
  getNormalizedInquiryPageConfig,
} from "@/features/inquiries/page-config";
import type {
  ServicePageSettingsInput,
} from "@/features/settings/schemas";
import {
  hasLiveServiceSlot,
  isUniqueViolation,
  lockServiceLimitEnforcement,
  resolveServicePlan,
} from "@/features/settings/service-limits";
import { db } from "@/lib/db/client";
import {
  activityLogs,
  services,
  businesses,
} from "@/lib/db/schema";
import { newEntityId } from "@/lib/ids";

type UpdateServicePageInput = {
  businessId: string;
  actorUserId: string;
  /** The service slug the action was bound to — the lookup key. */
  serviceSlug: string;
  values: ServicePageSettingsInput;
};

type UpdateServicePageSettingsResult =
  | {
      ok: true;
      previousSlug: string;
      nextSlug: string;
      previousServiceSlug: string;
      nextServiceSlug: string;
    }
  | {
      ok: false;
      reason:
        | "not-found"
        | "slug-taken"
        | "live-form-limit"
        | "invalid-target";
    };

export async function updateServicePageSettings({
  businessId,
  actorUserId,
  serviceSlug,
  values,
}: UpdateServicePageInput): Promise<UpdateServicePageSettingsResult> {
  const [currentBusiness, currentForm] = await Promise.all([
    db
      .select({
        id: businesses.id,
        slug: businesses.slug,
        name: businesses.name,
        shortDescription: businesses.shortDescription,
      })
      .from(businesses)
      .where(eq(businesses.id, businessId))
      .limit(1),
    db
      .select({
        id: services.id,
        slug: services.slug,
        isDefault: services.isDefault,
        publicInquiryEnabled: services.publicInquiryEnabled,
        inquiryFormConfig: services.inquiryFormConfig,
        inquiryPageConfig: services.inquiryPageConfig,
      })
      .from(services)
      .where(
        and(
          eq(services.businessId, businessId),
          eq(services.slug, serviceSlug),
          isNull(services.archivedAt),
        ),
      )
      .limit(1),
  ]);

  const business = currentBusiness[0];
  const form = currentForm[0];

  if (!business || !form) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  // The business default backs the shared `/inquire/<business>` URL. It has to
  // stay published, otherwise the business loses its public inquiry page.
  if (!values.publicInquiryEnabled && form.isDefault) {
    return {
      ok: false,
      reason: "invalid-target",
    };
  }

  if (values.slug !== form.slug) {
    const [conflictingForm] = await db
      .select({ id: services.id })
      .from(services)
      .where(
        and(
          eq(services.businessId, businessId),
          eq(services.slug, values.slug),
          ne(services.id, form.id),
        ),
      )
      .limit(1);

    if (conflictingForm) {
      return {
        ok: false,
        reason: "slug-taken",
      };
    }
  }

  const now = new Date();
  const inquiryFormConfig = getNormalizedInquiryFormConfig(form.inquiryFormConfig, {
    businessType: values.businessType,
  });
  const businessContact = createInquiryPageBusinessContact({
    phone: values.businessContactPhone,
    email: values.businessContactEmail,
    socialLinks: {
      facebook: values.businessFacebookUrl,
      instagram: values.businessInstagramUrl,
      twitterX: values.businessTwitterXUrl,
      linkedin: values.businessLinkedinUrl,
    },
  });
  const inquiryPageConfig = getNormalizedInquiryPageConfig(
    {
      ...form.inquiryPageConfig,
      template: values.template,
      mobileLayout: values.mobileLayout,
      showSupportingCards: values.showSupportingCards,
      showShowcaseImage: values.showShowcaseImage,
      showBusinessContact: values.showBusinessContact,
      eyebrow: values.eyebrow,
      headline: values.headline,
      description: values.description,
      brandTagline: values.brandTagline,
      formTitle: values.formTitle,
      formDescription: values.formDescription,
      businessContact,
      showcaseImage: values.showcaseImageUrl
        ? {
            url: values.showcaseImageUrl,
            frame: values.showcaseImageFrame,
            size: values.showcaseImageSize,
            crop: {
              x: values.showcaseImageCropX,
              y: values.showcaseImageCropY,
              zoom: values.showcaseImageCropZoom,
            },
          }
        : undefined,
      cards: values.cards,
      thankYouMessage: values.thankYouMessage,
    },
    {
      businessName: business.name,
      businessShortDescription: business.shortDescription,
      businessType: values.businessType,
    },
  );

  const plan = await resolveServicePlan(businessId);
  let limitExceeded = false;

  try {
    await db.transaction(async (tx) => {
      await lockServiceLimitEnforcement(tx, businessId);

      if (
        values.publicInquiryEnabled &&
        !form.publicInquiryEnabled &&
        !(await hasLiveServiceSlot(tx, businessId, plan, form.id))
      ) {
        limitExceeded = true;
        return;
      }

      await tx
        .update(services)
        .set({
          name: values.name,
          slug: values.slug,
          businessType: values.businessType,
          publicInquiryEnabled: values.publicInquiryEnabled,
          inquiryFormConfig,
          inquiryPageConfig,
          updatedAt: now,
        })
        .where(
          and(
            eq(services.businessId, businessId),
            eq(services.id, form.id),
          ),
        );

      await tx.insert(activityLogs).values({
        id: newEntityId(),
        businessId,
        actorUserId,
        type: "business.inquiry_form_page_updated",
        summary: `Inquiry page updated for ${values.slug}.`,
        metadata: {
          inquiryFormId: form.id,
          inquiryFormSlug: values.slug,
          previousInquiryFormSlug: form.slug,
          businessType: values.businessType,
          publicInquiryEnabled: values.publicInquiryEnabled,
          template: values.template,
          showSupportingCards: values.showSupportingCards,
          showShowcaseImage: values.showShowcaseImage,
          showBusinessContact: values.showBusinessContact,
          cardCount: values.cards.length,
          hasBusinessContact: Boolean(businessContact),
          hasShowcaseImage: Boolean(values.showcaseImageUrl),
        },
        createdAt: now,
        updatedAt: now,
      });
    });
  } catch (error) {
    // A concurrent rename can claim the slug between the pre-check and the
    // write; the unique index is the real arbiter.
    if (isUniqueViolation(error)) {
      return {
        ok: false,
        reason: "slug-taken",
      };
    }

    throw error;
  }

  if (limitExceeded) {
    return {
      ok: false,
      reason: "live-form-limit",
    };
  }

  return {
    ok: true,
    previousSlug: business.slug,
    nextSlug: business.slug,
    previousServiceSlug: form.slug,
    nextServiceSlug: values.slug,
  };
}
