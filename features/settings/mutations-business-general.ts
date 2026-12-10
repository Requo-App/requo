/** General business settings update: profile, slug, logo, contact defaults. */
/**
 * Business settings updates: general, quote, email-template, notification, and agent settings.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq, isNull, ne } from "drizzle-orm";

import { resolveSafeContentType } from "@/lib/files";
import {
  sanitizeBusinessLogoFileName,
  businessLogoBucket,
  businessLogoExtensionToMimeType,
} from "@/features/settings/utils";
import { db } from "@/lib/db/client";
import {
  activityLogs,
  services,
  businesses,
} from "@/lib/db/schema";
import { getObjectStorage } from "@/lib/storage";
import { newEntityId, prefixedId } from "@/lib/ids";
import type {
  UpdateBusinessGeneralSettingsInput,
  UpdateBusinessSettingsResult,
} from "./mutations-business-shared";
export async function updateBusinessSettings({
  businessId,
  actorUserId,
  values,
}: UpdateBusinessGeneralSettingsInput): Promise<UpdateBusinessSettingsResult> {
  const [currentBusiness] = await db
    .select({
      id: businesses.id,
      slug: businesses.slug,
      shortDescription: businesses.shortDescription,
      website: businesses.website,
      logoStoragePath: businesses.logoStoragePath,
      logoContentType: businesses.logoContentType,
    })
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .limit(1);

  if (!currentBusiness) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  const [conflictingBusiness] = await db
    .select({ id: businesses.id })
    .from(businesses)
    .where(and(eq(businesses.slug, values.slug), ne(businesses.id, businessId)))
    .limit(1);

  if (conflictingBusiness) {
    return {
      ok: false,
      reason: "slug-taken",
    };
  }

  const now = new Date();
  const logoFile = values.logo;
  const storage = logoFile ? getObjectStorage() : null;
  const previousLogoStoragePath = currentBusiness.logoStoragePath;
  const nextLogoContentType = logoFile
    ? resolveSafeContentType(logoFile, {
        extensionToMimeType: businessLogoExtensionToMimeType,
        fallback: "application/octet-stream",
      })
    : null;
  const nextLogoStoragePath =
    logoFile && storage
      ? `${businessId}/logo/${prefixedId("asset")}-${sanitizeBusinessLogoFileName(
          logoFile.name,
        )}`
      : null;

  if (nextLogoStoragePath && storage && logoFile) {
    await storage.put({
      bucket: businessLogoBucket,
      path: nextLogoStoragePath,
      body: new Uint8Array(await logoFile.arrayBuffer()),
      contentType: nextLogoContentType ?? "application/octet-stream",
    });
  }

  try {
    await db.transaction(async (tx) => {
      const previousShortDescription = currentBusiness.shortDescription?.trim() || undefined;
      const nextShortDescription = values.shortDescription?.trim() || undefined;

      await tx
        .update(businesses)
        .set({
          name: values.name,
          slug: values.slug,
          countryCode: values.countryCode ?? null,
          shortDescription: values.shortDescription ?? null,
          contactEmail: values.contactEmail ?? null,
          website: values.website ?? null,
          logoStoragePath: values.removeLogo
            ? nextLogoStoragePath
            : nextLogoStoragePath ?? previousLogoStoragePath ?? null,
          logoContentType: values.removeLogo
            ? nextLogoContentType
            : nextLogoContentType ?? currentBusiness.logoContentType ?? null,
          defaultCurrency: values.defaultCurrency,
          defaultEmailSignature: values.defaultEmailSignature ?? null,
          updatedAt: now,
        })
        .where(eq(businesses.id, businessId));

      const serviceRows = await tx
        .select({
          id: services.id,
          inquiryPageConfig: services.inquiryPageConfig,
        })
        .from(services)
        .where(
          and(
            eq(services.businessId, businessId),
            isNull(services.archivedAt),
          ),
        );

      for (const service of serviceRows) {
        const currentBrandTagline =
          service.inquiryPageConfig?.brandTagline?.trim() || undefined;
        const shouldSyncBrandTagline =
          currentBrandTagline === previousShortDescription ||
          currentBrandTagline === undefined;

        if (!shouldSyncBrandTagline || currentBrandTagline === nextShortDescription) {
          continue;
        }

        await tx
          .update(services)
          .set({
            inquiryPageConfig: {
              ...service.inquiryPageConfig,
              brandTagline: nextShortDescription,
            },
            updatedAt: now,
          })
          .where(eq(services.id, service.id));
      }

      await tx.insert(activityLogs).values({
        id: newEntityId(),
        businessId,
        actorUserId,
        type: "business.settings_updated",
        summary: "Business settings updated.",
        metadata: {
          slug: values.slug,
          countryCode: values.countryCode ?? null,
          defaultCurrency: values.defaultCurrency,
          hasLogo: Boolean(logoFile || previousLogoStoragePath) && !values.removeLogo,
        },
        createdAt: now,
        updatedAt: now,
      });
    });
  } catch (error) {
    if (nextLogoStoragePath && storage) {
      try {
        await storage.delete({
          bucket: businessLogoBucket,
          path: nextLogoStoragePath,
        });
      } catch (cleanupError) {
        console.error(
          "Failed to clean up uploaded business logo after a database error.",
          cleanupError,
        );
      }
    }

    throw error;
  }

  const shouldRemovePreviousLogo =
    previousLogoStoragePath &&
    ((Boolean(nextLogoStoragePath) && nextLogoStoragePath !== previousLogoStoragePath) ||
      (values.removeLogo && !nextLogoStoragePath));

  if (shouldRemovePreviousLogo && previousLogoStoragePath) {
    try {
      await getObjectStorage().delete({
        bucket: businessLogoBucket,
        path: previousLogoStoragePath,
      });
    } catch (error) {
      console.error("Failed to clean up the previous business logo.", error);
    }
  }

  return {
    ok: true,
    previousSlug: currentBusiness.slug,
    nextSlug: values.slug,
  };
}
