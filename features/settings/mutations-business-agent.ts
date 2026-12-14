/** Agent settings update: public chat configuration. */
/**
 * Business settings updates: general, quote, email-template, notification, and agent settings.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  activityLogs,
  businesses,
} from "@/lib/db/schema";
import { newEntityId } from "@/lib/ids";
import type {
  UpdateBusinessAgentSettingsInput,
  UpdateBusinessSettingsResult,
} from "./mutations-business-shared";
export async function updateBusinessAgentSettings({
  businessId,
  actorUserId,
  values,
}: UpdateBusinessAgentSettingsInput): Promise<UpdateBusinessSettingsResult> {
  const [business] = await db
    .select({
      id: businesses.id,
      slug: businesses.slug,
    })
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .limit(1);

  if (!business) {
    return {
      ok: false,
      reason: "not-found",
    };
  }

  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(businesses)
      .set({
        agentEnabled: values.agentEnabled,
        agentConfig: {
          tone: values.tone,
          // Omit rather than store an empty string: the prompt builders treat
          // an absent value as "no instructions" and skip the block entirely.
          ...(values.agentInstructions
            ? { instructions: values.agentInstructions }
            : {}),
        },
        updatedAt: now,
      })
      .where(eq(businesses.id, businessId));

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      actorUserId,
      type: "business.ai_agent_settings_updated",
      summary: "Agent settings updated.",
      metadata: {
        // Persisted key from the AI-agent naming era. Keep it stable for
        // historical activity rows and external audit queries.
        aiAgentEnabled: values.agentEnabled,
        tone: values.tone,
        hasInstructions: Boolean(values.agentInstructions),
      },
      createdAt: now,
      updatedAt: now,
    });
  });

  return {
    ok: true,
    previousSlug: business.slug,
    nextSlug: business.slug,
  };
}

