/** Assistant message persistence, session state, and tool confirmations. */
import { generateAssistantTitle } from "./session-service-lifecycle";

import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import { nanoid } from "nanoid";

import { db } from "@/lib/db/client";
import {
  assistantMessages,
  assistantSessions,
} from "@/lib/db/schema/assistant";

export async function addMessage({
  sessionId,
  role,
  content,
  toolName,
  toolCallId,
  provider,
  model,
  metadata = {},
}: {
  sessionId: string;
  role: "user" | "assistant" | "tool" | "system";
  content: string;
  toolName?: string;
  toolCallId?: string;
  provider?: string;
  model?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  if ((role === "user" || role === "assistant") && !content.trim()) {
    return;
  }

  const messageId = `oam_${nanoid(24)}`;

  await db.insert(assistantMessages).values({
    id: messageId,
    sessionId,
    role,
    content,
    toolName,
    toolCallId,
    provider,
    model,
    metadata,
    createdAt: new Date(),
  });

  // Update session's last_message_at timestamp
  await db
    .update(assistantSessions)
    .set({ lastMessageAt: new Date(), updatedAt: new Date() })
    .where(eq(assistantSessions.id, sessionId));

  // Derive the sidebar title from the opening user message (only while unset,
  // so an explicit rename is never overwritten).
  if (role === "user" && content.trim()) {
    await db
      .update(assistantSessions)
      .set({
        title: generateAssistantTitle(content),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(assistantSessions.id, sessionId),
          isNull(assistantSessions.title),
        ),
      );
  }
}

/**
 * Update session state (e.g., lastMentioned entities).
 *
 * The pending confirmations live in the same JSON column as the caller's
 * state, so the update merges instead of replacing: a confirmation staged
 * for approval must survive any later state write. The row is locked for the
 * read-merge-write so two concurrent updates cannot drop each other's work.
 */

export async function updateSessionState({
  sessionId,
  state,
}: {
  sessionId: string;
  state: Record<string, unknown>;
}): Promise<void> {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ state: assistantSessions.state })
      .from(assistantSessions)
      .where(eq(assistantSessions.id, sessionId))
      .limit(1)
      .for("update");

    const current = ((row?.state as AssistantSessionState | null) ??
      {}) as AssistantSessionState;
    const nextState: AssistantSessionState = { ...current, ...state };

    if (current.pendingConfirmations && !state.pendingConfirmations) {
      nextState.pendingConfirmations = current.pendingConfirmations;
    }

    await tx
      .update(assistantSessions)
      .set({ state: nextState, updatedAt: new Date() })
      .where(eq(assistantSessions.id, sessionId));
  });
}

/**
 * List recent sessions for a user in a business.
 */

export type PendingToolConfirmation = {
  confirmationId: string;
  operation: string;
  parameters: Record<string, unknown>;
  confirmationPrompt: string;
  createdAt: string;
};

type AssistantSessionState = {
  lastMentioned?: Record<string, unknown>;
  pendingConfirmations?: Record<string, PendingToolConfirmation>;
  [key: string]: unknown;
};

/**
 * How long a staged confirmation stays approvable. An approval the owner
 * days later would be applied against state they never saw.
 */
const PENDING_CONFIRMATION_TTL_MS = 30 * 60 * 1000;

/**
 * Stage a high-risk operation for explicit confirmation. The Tool itself must
 * not execute until `consumeToolConfirmation` returns the pending operation
 * with an approval decision.
 */

export async function requestToolConfirmation({
  sessionId,
  operation,
  parameters,
  confirmationPrompt,
}: {
  sessionId: string;
  operation: string;
  parameters: Record<string, unknown>;
  confirmationPrompt: string;
}): Promise<string> {
  const confirmationId = `confirm_${nanoid(16)}`;

  await db.transaction(async (tx) => {
    // Lock the session while reading and staging, so a concurrent state
    // update cannot drop the confirmation.
    const [row] = await tx
      .select({ state: assistantSessions.state })
      .from(assistantSessions)
      .where(eq(assistantSessions.id, sessionId))
      .limit(1)
      .for("update");

    const state = ((row?.state as AssistantSessionState | null) ??
      {}) as AssistantSessionState;
    const pendingConfirmations = {
      ...(state.pendingConfirmations ?? {}),
      [confirmationId]: {
        confirmationId,
        operation,
        parameters,
        confirmationPrompt,
        createdAt: new Date().toISOString(),
      },
    };

    await tx
      .update(assistantSessions)
      .set({ state: { ...state, pendingConfirmations }, updatedAt: new Date() })
      .where(eq(assistantSessions.id, sessionId));
  });

  return confirmationId;
}

/**
 * Consume a staged confirmation exactly once. Returns the pending operation
 * (or null when unknown / already consumed).
 */
export async function consumeToolConfirmation({
  businessId,
  userId,
  sessionId,
  confirmationId,
}: {
  businessId: string;
  userId: string;
  sessionId: string;
  confirmationId: string;
}): Promise<PendingToolConfirmation | null> {
  return db.transaction(async (tx) => {
    // Lock the scoped session while reading and removing the confirmation so
    // concurrent approvals cannot both execute the same operation.
    const [row] = await tx
      .select({ state: assistantSessions.state })
      .from(assistantSessions)
      .where(
        and(
          eq(assistantSessions.id, sessionId),
          eq(assistantSessions.businessId, businessId),
          eq(assistantSessions.userId, userId),
        ),
      )
      .for("update")
      .limit(1);

    const state = ((row?.state as AssistantSessionState | null) ?? {}) as AssistantSessionState;
    const pending = state.pendingConfirmations?.[confirmationId] ?? null;
    if (!pending) return null;

    // A staged confirmation expires. Without a bound, an approval could be
    // applied days later, against state the owner never saw.
    const createdAt = Date.parse(pending.createdAt);
    if (
      Number.isFinite(createdAt) &&
      Date.now() - createdAt > PENDING_CONFIRMATION_TTL_MS
    ) {
      const { [confirmationId]: _expired, ...rest } = state.pendingConfirmations ?? {};
      await tx
        .update(assistantSessions)
        .set({
          state: { ...state, pendingConfirmations: rest },
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(assistantSessions.id, sessionId),
            eq(assistantSessions.businessId, businessId),
            eq(assistantSessions.userId, userId),
          ),
        );

      return null;
    }

    const { [confirmationId]: _consumed, ...rest } = state.pendingConfirmations ?? {};
    await tx
      .update(assistantSessions)
      .set({
        state: { ...state, pendingConfirmations: rest },
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(assistantSessions.id, sessionId),
          eq(assistantSessions.businessId, businessId),
          eq(assistantSessions.userId, userId),
        ),
      );

    return pending;
  });
}

