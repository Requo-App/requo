/** Admin AI event queries: input-safety/security events and fallback routing events. */
/**
 * Admin AI queries: AI overview, requests, errors, security/routing events, providers, capacity.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import {
  desc,
} from "drizzle-orm";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import {
  ADMIN_AI_SECURITY_EVENTS_LIMIT,
  ADMIN_AI_ROUTING_EVENTS_LIMIT,
} from "@/features/admin/constants";
import type {
  AdminAiSecurityEvent,
  AdminAiRoutingEvent,
} from "@/features/admin/types";
import { db } from "@/lib/db/client";
import {
  aiRoutingEvents,
  aiSecurityEvents,
} from "@/lib/db/schema";

async function listAdminAiSecurityEventsInner(): Promise<
  AdminAiSecurityEvent[]
> {
  const securityRows = await db
    .select({
      id: aiSecurityEvents.id,
      eventType: aiSecurityEvents.eventType,
      patternMatched: aiSecurityEvents.patternMatched,
      businessId: aiSecurityEvents.businessId,
      createdAt: aiSecurityEvents.createdAt,
    })
    .from(aiSecurityEvents)
    .orderBy(desc(aiSecurityEvents.createdAt), desc(aiSecurityEvents.id))
    .limit(ADMIN_AI_SECURITY_EVENTS_LIMIT);

  return securityRows.map((row) => ({
    id: row.id,
    eventType: row.eventType,
    patternMatched: row.patternMatched,
    businessId: row.businessId,
    createdAt: row.createdAt,
  }));
}

async function listAdminAiRoutingEventsInner(): Promise<
  AdminAiRoutingEvent[]
> {
  const routingRows = await db
    .select({
      id: aiRoutingEvents.id,
      correlationId: aiRoutingEvents.correlationId,
      eventType: aiRoutingEvents.eventType,
      taskType: aiRoutingEvents.taskType,
      userId: aiRoutingEvents.userId,
      businessId: aiRoutingEvents.businessId,
      provider: aiRoutingEvents.provider,
      model: aiRoutingEvents.model,
      reason: aiRoutingEvents.reason,
      statusCode: aiRoutingEvents.statusCode,
      latencyMs: aiRoutingEvents.latencyMs,
      attempt: aiRoutingEvents.attempt,
      createdAt: aiRoutingEvents.createdAt,
    })
    .from(aiRoutingEvents)
    .orderBy(desc(aiRoutingEvents.createdAt), desc(aiRoutingEvents.id))
    .limit(ADMIN_AI_ROUTING_EVENTS_LIMIT);

  return routingRows.map((row) => ({
    id: row.id,
    correlationId: row.correlationId,
    eventType: row.eventType,
    taskType: row.taskType,
    userId: row.userId,
    businessId: row.businessId,
    provider: row.provider,
    model: row.model,
    reason: row.reason,
    statusCode: row.statusCode,
    latencyMs: row.latencyMs,
    attempt: row.attempt,
    createdAt: row.createdAt,
  }));
}

/** Newest input-safety and output-filtering events (`/admin/ai/errors`). */
export const listAdminAiSecurityEvents = cache(
  async (): Promise<AdminAiSecurityEvent[]> => {
    await requireAdminUser();

    return listAdminAiSecurityEventsInner();
  },
);

/**
 * Newest fallback attempts and post-fallback serving models
 * (`/admin/ai/errors`). Routing rows carry a correlation ID and stable
 * failure kind — never prompts, responses, or raw provider error bodies.
 */
export const listAdminAiRoutingEvents = cache(
  async (): Promise<AdminAiRoutingEvent[]> => {
    await requireAdminUser();

    return listAdminAiRoutingEventsInner();
  },
);
