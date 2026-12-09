"use server";

import { headers } from "next/headers";
import {
  createAgentSession,
} from "@/features/agent/session-service";
import { db } from "@/lib/db/client";
import {
  businesses,
} from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import { hasFeatureAccess } from "@/lib/plans/entitlements";
import { getEffectivePlanForBusiness } from "@/lib/billing/subscription-service";
import { checkAgentSessionLimit } from "@/lib/ai/conversation-limits";
import {
  assertPublicActionRateLimit,
  getPublicActionClientIpAddress,
} from "@/lib/public-action-rate-limit";
import { sessionMetadataSchema } from "@/features/agent/schemas";
import { getOperationalBusinessCondition } from "@/features/businesses/lifecycle";

/** Public agent session creation action. */

type CreateSessionResult =
  | {
      success: true;
      sessionToken: string;
      expiresAt: string;
    }
  | {
      success: false;
      error: string;
    };

/**
 * Create a new agent session for a business (public action, no auth required).
 * Used by the public chat page to start a conversation.
 */
export async function createAgentSessionAction({
  businessSlug,
  metadata,
}: {
  businessSlug: string;
  metadata?: {
    userAgent?: string;
    ipAddress?: string;
  };
}): Promise<CreateSessionResult> {
  try {
    // Load business by slug
    const [business] = await db
      .select({
        id: businesses.id,
        name: businesses.name,
        agentEnabled: businesses.agentEnabled,
      })
      .from(businesses)
      .where(
        and(eq(businesses.slug, businessSlug), getOperationalBusinessCondition()),
      )
      .limit(1);

    if (!business) {
      return {
        success: false,
        error: "Business not found",
      };
    }

    if (!business.agentEnabled) {
      return {
        success: false,
        error: "Agent is not available for this business",
      };
    }

    // Resolve from `business_subscriptions` so a grace-period or
    // cancellation cutoff is enforced even before the daily expiry cron
    // rewrites the denormalized `businesses.plan` column.
    const effectivePlan = await getEffectivePlanForBusiness(business.id);

    if (!hasFeatureAccess(effectivePlan, "agent")) {
      return {
        success: false,
        error: "Agent is not available on this plan",
      };
    }

    // Anonymous session creation is rate-limited per IP so an
    // unauthenticated caller cannot mint sessions without bound.
    //
    // The User-Agent is client-controlled, so the fingerprint bucket alone
    // does not bound a sender that rotates it: `ipLimit` is the bucket that
    // actually bounds one address.
    const headerStore = await headers();
    const clientIp = getPublicActionClientIpAddress(headerStore);
    const creationAllowed = await assertPublicActionRateLimit({
      action: "public-inquiry-submit",
      scope: `agent-create:${clientIp}`,
      limit: 20,
      ipLimit: 20,
      windowMs: 60 * 60 * 1000,
    });

    if (!creationAllowed) {
      return {
        success: false,
        error: "Too many conversations started. Please try again later.",
      };
    }

    // Per-business monthly session bucket (separate from owner allowance).
    const bucket = await checkAgentSessionLimit({
      businessId: business.id,
      plan: effectivePlan,
    });
    if (!bucket.allowed) {
      return {
        success: false,
        error: bucket.message,
      };
    }

    // Create session
    // The metadata comes from a public, unauthenticated action, so it is
    // parsed and bounded before it is persisted: unknown keys and oversized
    // values must not reach the metadata column.
    const parsedMetadata = sessionMetadataSchema.safeParse(metadata ?? {});

    const result = await createAgentSession({
      businessId: business.id,
      metadata: parsedMetadata.success ? parsedMetadata.data : {},
    });

    return {
      success: true,
      sessionToken: result.publicToken,
      expiresAt: result.expiresAt.toISOString(),
    };
  } catch (error) {
    console.error("Create agent session error:", error);
    return {
      success: false,
      error: "Failed to start conversation. Please try again.",
    };
  }
}
