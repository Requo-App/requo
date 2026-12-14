/** Assistant transcript loading for one session. */

import "server-only";

import {
  loadAssistantSession,
  type AssistantTranscriptRow,
} from "./session-service-lifecycle";

export async function loadAssistantTranscript({
  businessId,
  userId,
  sessionId,
  limit = 100,
}: {
  businessId: string;
  userId: string;
  sessionId: string;
  limit?: number;
}): Promise<{
  sessionId: string;
  title: string | null;
  rows: AssistantTranscriptRow[];
} | null> {
  const session = await loadAssistantSession({
    businessId,
    userId,
    sessionId,
    messageLimit: limit,
  });

  if (!session) return null;

  return {
    sessionId: session.sessionId,
    title: session.title,
    // Rows arrive oldest-first from `loadAssistantSession`. Ids are only
    // missing for rows written before the column existed; a positional
    // fallback keeps React keys stable for those.
    rows: session.messages.map((message, index) => ({
      id: message.id ?? `${session.sessionId}-${index}`,
      role: message.role,
      content: message.content,
      toolName: message.toolName ?? null,
      toolCallId: message.toolCallId ?? null,
    })),
  };
}

/** Rename a session (member-scoped). Returns false when not found. */
