import "server-only";

import { and, asc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { cache } from "react";

import {
  type BusinessMemberRole,
  businessMemberRoleMeta,
  canManageOperationalBusinessSettings,
  hasBusinessRoleAccess,
} from "@/lib/business-members";
import {
  getOptionalSession,
  requireUser,
} from "@/lib/auth/session";
import {
  activeBusinessSlugCookieName,
} from "@/features/businesses/routes";
import { db } from "@/lib/db/client";
import {
  user,
  businessMembers,
  businesses,
} from "@/lib/db/schema";

import {
  getBusinessMembershipsForUser,
  getBusinessContextForMembershipSlug,
} from "./business-access-memberships";
import type {
  BusinessActionContextResult,
  BusinessMessagingSettings,
} from "./business-access-types";

export { getBusinessRoleSortExpression } from "./business-access-types";
export type {
  BusinessActionBlockedReason,
  BusinessActionContextResult,
  BusinessContext,
  BusinessMessagingSettings,
} from "./business-access-types";
export {
  businessSlugExists,
  getBusinessContextForMembershipSlug,
  getBusinessMembershipsForUser,
} from "./business-access-memberships";

const getActiveBusinessSlug = cache(async () => {
  const cookieStore = await cookies();

  return cookieStore.get(activeBusinessSlugCookieName)?.value ?? null;
});

export const getBusinessContextForUser = cache(async (
  userId: string,
  businessSlug?: string | null,
) => {
  const isExplicitSlugRequest =
    businessSlug !== undefined && businessSlug !== null;
  const requestedBusinessSlug =
    businessSlug === undefined ? await getActiveBusinessSlug() : businessSlug;

  if (requestedBusinessSlug) {
    const scopedContext = await getBusinessContextForMembershipSlug(
      userId,
      requestedBusinessSlug,
      false,
    );

    if (scopedContext) {
      return scopedContext;
    }

    // Explicit slug requests must not silently fall back to another
    // business. Cookie-derived lookups (businessSlug === undefined) keep
    // the first-membership fallback for UX when no cookie is set.
    if (isExplicitSlugRequest) {
      return null;
    }
  }

  const memberships = await getBusinessMembershipsForUser(userId, "active");

  return memberships[0] ?? null;
});

export async function requireBusinessContextForUser(
  userId: string,
  businessSlug?: string | null,
) {
  const context = await getBusinessContextForUser(userId, businessSlug);

  if (!context) {
    throw new Error("No business membership found for the current user.");
  }

  return context;
}

export const requireCurrentBusinessContext = cache(async () => {
  const user = await requireUser();
  const businessContext = await requireBusinessContextForUser(user.id);

  return {
    user,
    businessContext,
  };
});

export async function getCurrentBusinessRequestContext() {
  const session = await getOptionalSession();

  if (!session) {
    return null;
  }

  const businessContext = await getBusinessContextForUser(session.user.id);

  if (!businessContext) {
    return null;
  }

  return {
    user: session.user,
    businessContext,
  };
}

export async function getBusinessRequestContextForSlug(slug: string) {
  const session = await getOptionalSession();

  if (!session) {
    return null;
  }

  const businessContext = await getBusinessContextForMembershipSlug(
    session.user.id,
    slug,
  );

  if (!businessContext) {
    return null;
  }

  return {
    user: session.user,
    businessContext,
  };
}

export async function getBusinessActionContext({
  businessSlug,
  minimumRole = "staff",
  requireActiveBusiness = false,
  unauthorizedMessage,
}: {
  businessSlug?: string | null;
  minimumRole?: BusinessMemberRole;
  requireActiveBusiness?: boolean;
  unauthorizedMessage?: string;
} = {}): Promise<BusinessActionContextResult> {
  const user = await requireUser();
  const businessContext = businessSlug
    ? await getBusinessContextForMembershipSlug(user.id, businessSlug, true)
    : await getBusinessContextForUser(user.id);

  if (!businessContext) {
    return {
      ok: false,
      error: "Create a business first, then try again.",
      reason: "business_required",
    };
  }

  if (!hasBusinessRoleAccess(businessContext.role, minimumRole)) {
    return {
      ok: false,
      error:
        unauthorizedMessage ??
        `${businessMemberRoleMeta[minimumRole].label} access is required for that action.`,
      reason: "insufficient_role",
    };
  }

  if (
    requireActiveBusiness &&
    businessContext.business.recordState !== "active"
  ) {
    if (businessContext.business.recordState === "locked") {
      return {
        ok: false,
        error:
          "This business is locked on your current plan. Upgrade to unlock operational actions.",
        reason: "business_locked_by_plan",
      };
    }

    return {
      ok: false,
      error: "Restore this business before doing that.",
      reason: "business_not_active",
    };
  }

  return {
    ok: true,
    user,
    businessContext,
  };
}

export async function getOwnerBusinessActionContext() {
  return getBusinessActionContext({
    minimumRole: "owner",
    requireActiveBusiness: true,
    unauthorizedMessage: "Only the business owner can do that.",
  });
}

export async function getOperationalBusinessActionContext() {
  return getBusinessActionContext({
    minimumRole: "manager",
    requireActiveBusiness: true,
    unauthorizedMessage: "Only an owner or manager can do that.",
  });
}

export async function getMemberBusinessActionContext() {
  return getBusinessActionContext({
    minimumRole: "staff",
    requireActiveBusiness: true,
    unauthorizedMessage: "You do not have access to that business action.",
  });
}

export function hasOperationalBusinessAccess(role: BusinessMemberRole) {
  return canManageOperationalBusinessSettings(role);
}

export const getBusinessOwnerEmails = cache(async (businessId: string) => {
  const rows = await db
    .select({
      email: user.email,
    })
    .from(businessMembers)
    .innerJoin(user, eq(businessMembers.userId, user.id))
    .where(
      and(
        eq(businessMembers.businessId, businessId),
        eq(businessMembers.role, "owner"),
      ),
    )
    .orderBy(asc(user.email));

  const dedupedEmails = new Map<string, string>();

  for (const row of rows) {
    const email = row.email.trim();

    if (!email) {
      continue;
    }

    const key = email.toLowerCase();

    if (!dedupedEmails.has(key)) {
      dedupedEmails.set(key, email);
    }
  }

  return Array.from(dedupedEmails.values());
});

export const getBusinessMessagingSettings = cache(async (businessId: string) => {
  const [business] = await db
    .select({
      id: businesses.id,
      name: businesses.name,
      slug: businesses.slug,
      shortDescription: businesses.shortDescription,
      contactEmail: businesses.contactEmail,
      defaultEmailSignature: businesses.defaultEmailSignature,
      quoteEmailTemplate: businesses.quoteEmailTemplate,
      invoiceEmailTemplate: businesses.invoiceEmailTemplate,
      quoteFollowUpTemplate: businesses.quoteFollowUpTemplate,
      notifyOnNewInquiry: businesses.notifyOnNewInquiry,
      notifyOnQuoteSent: businesses.notifyOnQuoteSent,
      notifyOnQuoteResponse: businesses.notifyOnQuoteResponse,
      notifyInAppOnNewInquiry: businesses.notifyInAppOnNewInquiry,
      notifyInAppOnQuoteSent: businesses.notifyInAppOnQuoteSent,
      notifyInAppOnQuoteResponse: businesses.notifyInAppOnQuoteResponse,
      notifyOnMemberInviteResponse: businesses.notifyOnMemberInviteResponse,
      notifyInAppOnMemberInviteResponse: businesses.notifyInAppOnMemberInviteResponse,
      notifyPushOnNewInquiry: businesses.notifyPushOnNewInquiry,
      notifyPushOnQuoteSent: businesses.notifyPushOnQuoteSent,
      notifyPushOnQuoteResponse: businesses.notifyPushOnQuoteResponse,
      notifyPushOnMemberInviteResponse: businesses.notifyPushOnMemberInviteResponse,
      notifyOnFollowUpReminder: businesses.notifyOnFollowUpReminder,
      notifyInAppOnFollowUpReminder: businesses.notifyInAppOnFollowUpReminder,
      notifyOnQuoteExpiring: businesses.notifyOnQuoteExpiring,
      notifyInAppOnQuoteExpiring: businesses.notifyInAppOnQuoteExpiring,
    })
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .limit(1);

  if (!business) {
    return business satisfies BusinessMessagingSettings | undefined;
  }

  const {
    normalizeInvoiceEmailTemplate,
    normalizeQuoteEmailTemplate,
    normalizeQuoteFollowUpTemplate,
  } = await import("@/features/settings/email-templates");

  return {
    ...business,
    quoteEmailTemplate: normalizeQuoteEmailTemplate(
      business.quoteEmailTemplate as Parameters<
        typeof normalizeQuoteEmailTemplate
      >[0],
    ),
    invoiceEmailTemplate: normalizeInvoiceEmailTemplate(
      business.invoiceEmailTemplate as Parameters<
        typeof normalizeInvoiceEmailTemplate
      >[0],
    ),
    quoteFollowUpTemplate: normalizeQuoteFollowUpTemplate(
      business.quoteFollowUpTemplate as Parameters<
        typeof normalizeQuoteFollowUpTemplate
      >[0],
    ),
  } satisfies BusinessMessagingSettings;
});

