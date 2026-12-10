/** Assistant session lifecycle: title derivation, load/create, rename, delete, list. */

import "server-only";

import { and, desc, eq, sql } from "drizzle-orm";
import { nanoid } from "nanoid";

import { db } from "@/lib/db/client";
import {
  assistantMessages,
  assistantSessions,
} from "@/lib/db/schema/assistant";
import type { AssistantSession } from "@/features/assistant/types";

export function generateAssistantTitle(firstMessage: string): string {
  const singleLine = firstMessage.replace(/\s+/g, " ").trim();
  if (singleLine.length <= 60) return singleLine || "New conversation";
  return `${singleLine.slice(0, 57).trimEnd()}…`;
}

/**
 * Load or create an assistant session.
 * If sessionId is provided and exists, loads it. Otherwise creates a new session.
 */
export async function loadOrCreateSession({
  businessId,
  userId,
  userRole,
  plan,
  sessionId,
}: {
  businessId: string;
  userId: string;
  userRole: string;
  plan: string;
  sessionId?: string;
}): Promise<AssistantSession> {
  // Try to load existing session if sessionId provided
  if (sessionId) {
    const existing = await db.query.assistantSessions.findFirst({
      where: and(
        eq(assistantSessions.id, sessionId),
        eq(assistantSessions.businessId, businessId),
        eq(assistantSessions.userId, userId),
      ),
      with: {
        messages: {
          // (createdAt, id) keeps same-millisecond tool rows in a stable order.
          orderBy: [
            desc(assistantMessages.createdAt),
            desc(assistantMessages.id),
          ],
          limit: 50, // Last 50 messages for context
        },
      },
    });

    if (existing) {
      return {
        sessionId: existing.id,
        businessId: existing.businessId,
        userId: existing.userId,
        userRole,
        plan,
        title: existing.title,
        state: {
          lastMentioned:
            (existing.state as { lastMentioned?: Record<string, unknown> } | null)
              ?.lastMentioned || {},
        },
        messages: existing.messages
          .reverse()
          .map(
            (m: {
              role: string;
              content: string;
              toolName?: string | null;
              toolCallId?: string | null;
              id?: string;
            }) => ({
              role: m.role,
              content: m.content,
              toolName: m.toolName ?? null,
              toolCallId: m.toolCallId ?? null,
              id: m.id,
            }),
          ),
        createdAt: existing.createdAt,
        updatedAt: existing.updatedAt,
      };
    }
  }

  // Create new session
  const newSessionId = `oas_${nanoid(24)}`;

  await db.insert(assistantSessions).values({
    id: newSessionId,
    businessId,
    userId,
    state: { lastMentioned: {} },
    metadata: {},
    createdAt: new Date(),
    updatedAt: new Date(),
    lastMessageAt: new Date(),
  });

  return {
    sessionId: newSessionId,
    businessId,
    userId,
    userRole,
    plan,
    title: null,
    state: { lastMentioned: {} },
    messages: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

/**
 * Create a new Assistant Session owned by the server.
 *
 * The server mints the identifier (`oas_*`); the client must never mint one.
 * Optionally persists the opening user message and derives the title from it,
 * so a session exists only once a real conversation starts.
 */

/**
 * Read-only session load. Returns null when the session does not belong to
 * the member — never creates a row (safe for GET / prefetch).
 */
export async function loadAssistantSession({
  businessId,
  userId,
  sessionId,
  messageLimit = 50,
}: {
  businessId: string;
  userId: string;
  sessionId: string;
  messageLimit?: number;
}): Promise<AssistantSession | null> {
  const existing = await db.query.assistantSessions.findFirst({
    where: and(
      eq(assistantSessions.id, sessionId),
      eq(assistantSessions.businessId, businessId),
      eq(assistantSessions.userId, userId),
    ),
    with: {
      messages: {
        // (createdAt, id) keeps same-millisecond tool rows in a stable order.
        orderBy: [
          desc(assistantMessages.createdAt),
          desc(assistantMessages.id),
        ],
        limit: messageLimit,
      },
    },
  });

  if (!existing) return null;

  return {
    sessionId: existing.id,
    businessId: existing.businessId,
    userId: existing.userId,
    userRole: "",
    plan: "",
    title: existing.title,
    state: {
      lastMentioned:
        (existing.state as { lastMentioned?: Record<string, unknown> } | null)
          ?.lastMentioned || {},
    },
    messages: existing.messages
      .reverse()
      .map(
        (m: {
          role: string;
          content: string;
          toolName?: string | null;
          toolCallId?: string | null;
          id?: string;
          createdAt?: Date;
        }) => ({
          role: m.role,
          content: m.content,
          toolName: m.toolName ?? null,
          toolCallId: m.toolCallId ?? null,
          id: m.id,
          createdAt: m.createdAt,
        }),
      ),
    createdAt: existing.createdAt,
    updatedAt: existing.updatedAt,
  };
}

export type AssistantTranscriptRow = {
  id: string;
  role: string;
  content: string;
  toolName: string | null;
  toolCallId: string | null;
};

/**
 * Server-rendered transcript for one conversation.
 *
 * Returns null when the id does not belong to this member — a stale link or a
 * deleted conversation. Callers treat that as "start a new chat" rather than a
 * 404, because conversation identity now travels in `?session=`, which the
 * client rewrites as it mints.
 */

export async function renameAssistantSession({
  businessId,
  userId,
  sessionId,
  title,
}: {
  businessId: string;
  userId: string;
  sessionId: string;
  title: string;
}): Promise<boolean> {
  const clean = title.replace(/\s+/g, " ").trim().slice(0, 80);
  if (!clean) return false;

  const updated = await db
    .update(assistantSessions)
    .set({ title: clean, updatedAt: new Date() })
    .where(
      and(
        eq(assistantSessions.id, sessionId),
        eq(assistantSessions.businessId, businessId),
        eq(assistantSessions.userId, userId),
      ),
    )
    .returning({ id: assistantSessions.id });

  return updated.length > 0;
}

/** Delete a session and its messages (member-scoped, cascade). */
export async function deleteAssistantSession({
  businessId,
  userId,
  sessionId,
}: {
  businessId: string;
  userId: string;
  sessionId: string;
}): Promise<boolean> {
  const deleted = await db
    .delete(assistantSessions)
    .where(
      and(
        eq(assistantSessions.id, sessionId),
        eq(assistantSessions.businessId, businessId),
        eq(assistantSessions.userId, userId),
      ),
    )
    .returning({ id: assistantSessions.id });

  return deleted.length > 0;
}

export type AssistantSessionListItem = {
  id: string;
  title: string | null;
  lastMessageAt: Date;
  createdAt: Date;
};

/** Paginated member-scoped history, most recent first. */
export async function listAssistantSessions({
  businessId,
  userId,
  limit = 20,
  offset = 0,
}: {
  businessId: string;
  userId: string;
  limit?: number;
  offset?: number;
}): Promise<{ sessions: AssistantSessionListItem[]; total: number }> {
  const where = and(
    eq(assistantSessions.businessId, businessId),
    eq(assistantSessions.userId, userId),
  );

  const [rows, [{ count }]] = await Promise.all([
    db
      .select({
        id: assistantSessions.id,
        title: assistantSessions.title,
        lastMessageAt: assistantSessions.lastMessageAt,
        createdAt: assistantSessions.createdAt,
      })
      .from(assistantSessions)
      .where(where)
      .orderBy(desc(assistantSessions.lastMessageAt))
      .limit(Math.min(Math.max(limit, 1), 50))
      .offset(Math.max(offset, 0)),
    db
      .select({ count: sql<number>`count(*)` })
      .from(assistantSessions)
      .where(where),
  ]);

  const total = Number(count);
  return { sessions: rows, total };
}

/**
 * Add a message to an assistant session.
 *
 * Empty user/assistant rows are dropped: persisting `{role: "assistant",
 * content: ""}` poisons the next turn (the Google provider rejects messages
 * with no parts, and the UI renders a blank turn). Tool rows may legitimately
 * hold `"{}"`, so they are exempt.
 */
