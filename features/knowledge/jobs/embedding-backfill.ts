import "server-only";

import { and, asc, eq, gt, isNull, ne, or, type AnyColumn } from "drizzle-orm";

import { knowledgeEmbeddingText } from "@/features/knowledge/embedding-text";
import { invalidateKnowledgeCache } from "@/features/knowledge/knowledge-cache";
import { generateEmbeddings, getEmbeddingSettings } from "@/lib/ai/embeddings";
import { isAiProviderConfigured } from "@/lib/config/ai";
import { db } from "@/lib/db/client";
import {
  businessKnowledgeChunks,
  businessKnowledgeFiles,
  knowledgeEntries,
} from "@/lib/db/schema";


/**
 * Repairs rows whose embedding is `null`.
 *
 * Embedding generation is best-effort on the write path: a provider outage or
 * a rate limit leaves `null` behind and retrieval silently degrades to lexical
 * matching for that content. Nothing else ever revisits those rows, so without
 * this job the degradation is permanent. Runs hourly via Inngest
 * (`cron-embedding-backfill`).
 *
 * Scope is deliberately narrow — it only fills `IS NULL` rows. It never
 * re-embeds content that changed, because `business_memories` has no content
 * hash to detect staleness with, and re-embedding every chunk on every run
 * would cost a full provider sweep per hour.
 */

export const EMBEDDING_BACKFILL_BATCH_SIZE = 100; // per table, per run

export type EmbeddingBackfillSummary = {
  chunksScanned: number;
  chunksBackfilled: number;
  knowledgeEntriesScanned: number;
  knowledgeEntriesBackfilled: number;
  stillNull: number;
  businessesTouched: number;
  skipped?: "gemini-not-configured";
  nextCursor: string | null;
};

export type EmbeddingBackfillOptions = {
  cursor?: string | null;
  limit?: number;
};

type BackfillTable = "chunks" | "knowledge";

type BackfillCursor = {
  table: BackfillTable;
  afterId: string;
};

function encodeBackfillCursor(cursor: BackfillCursor): string {
  return `${cursor.table}:${cursor.afterId}`;
}

function decodeBackfillCursor(
  raw: string | null | undefined,
): BackfillCursor | null {
  if (!raw) return null;

  const separator = raw.indexOf(":");
  if (separator <= 0) return null;

  const table = raw.slice(0, separator);
  const afterId = raw.slice(separator + 1);

  if ((table !== "chunks" && table !== "knowledge") || !afterId) {
    return null;
  }

  return { table, afterId };
}

const EMPTY_SUMMARY: EmbeddingBackfillSummary = {
  chunksScanned: 0,
  chunksBackfilled: 0,
  knowledgeEntriesScanned: 0,
  knowledgeEntriesBackfilled: 0,
  stillNull: 0,
  businessesTouched: 0,
  nextCursor: null,
};

export async function backfillMissingEmbeddings(
  options: EmbeddingBackfillOptions = {},
): Promise<EmbeddingBackfillSummary> {
  const settings = getEmbeddingSettings();
  if (!isAiProviderConfigured(settings.providerId)) {
    return {
      ...EMPTY_SUMMARY,
      skipped: "gemini-not-configured",
      nextCursor: null,
    };
  }

  // Re-embed rows that are missing a vector or were produced by a different
  // model/dimension configuration. Old vectors are only overwritten after the
  // new one succeeds, so a failed run never destroys usable data.
  const mismatched = (model: AnyColumn, dimensions: AnyColumn) =>
    or(
      isNull(model),
      ne(model, settings.model),
      isNull(dimensions),
      ne(dimensions, settings.dimensions),
    );

  const hasLimit = options.limit !== undefined;
  const maxRows = options.limit ?? Number.POSITIVE_INFINITY;
  const resume = decodeBackfillCursor(options.cursor);
  let remaining = maxRows;
  let chunkRows: Array<{ id: string; businessId: string; content: string }> = [];
  let knowledgeRows: Array<{
    id: string;
    businessId: string;
    title: string;
    content: string;
  }> = [];
  let chunksMayHaveMore = false;
  let knowledgeMayHaveMore = false;

  // Ordering by id (UUIDv7 for current rows) is a stable keyset cursor across
  // steps and still avoids re-selecting poison rows that failed to embed.
  if (resume?.table !== "knowledge" && remaining > 0) {
    const chunkLimit = Math.min(EMBEDDING_BACKFILL_BATCH_SIZE, remaining);
    const chunkConditions = [
      mismatched(
        businessKnowledgeChunks.embeddingModel,
        businessKnowledgeChunks.embeddingDimensions,
      ),
      // Only files that finished processing — a failed upload has no
      // trustworthy text to embed.
      eq(businessKnowledgeFiles.status, "ready"),
    ];

    if (resume?.table === "chunks") {
      chunkConditions.push(gt(businessKnowledgeChunks.id, resume.afterId));
    }

    chunkRows = await db
      .select({
        id: businessKnowledgeChunks.id,
        businessId: businessKnowledgeChunks.businessId,
        content: businessKnowledgeChunks.content,
      })
      .from(businessKnowledgeChunks)
      .innerJoin(
        businessKnowledgeFiles,
        eq(businessKnowledgeChunks.fileId, businessKnowledgeFiles.id),
      )
      .where(and(...chunkConditions))
      .orderBy(asc(businessKnowledgeChunks.id))
      .limit(chunkLimit);

    remaining -= chunkRows.length;
    chunksMayHaveMore = chunkRows.length === chunkLimit;
  }

  // Without a step limit the script backfills both tables in one call, like
  // before batching was added.
  if ((!chunksMayHaveMore || !hasLimit) && remaining > 0) {
    const knowledgeLimit = Math.min(EMBEDDING_BACKFILL_BATCH_SIZE, remaining);
    const knowledgeConditions = [
      mismatched(
        knowledgeEntries.embeddingModel,
        knowledgeEntries.embeddingDimensions,
      ),
    ];

    if (resume?.table === "knowledge") {
      knowledgeConditions.push(gt(knowledgeEntries.id, resume.afterId));
    }

    knowledgeRows = await db
      .select({
        id: knowledgeEntries.id,
        businessId: knowledgeEntries.businessId,
        title: knowledgeEntries.title,
        content: knowledgeEntries.content,
      })
      .from(knowledgeEntries)
      .where(and(...knowledgeConditions))
      .orderBy(asc(knowledgeEntries.id))
      .limit(knowledgeLimit);

    remaining -= knowledgeRows.length;
    knowledgeMayHaveMore = knowledgeRows.length === knowledgeLimit;
  }

  const touchedBusinessIds = new Set<string>();
  let chunksBackfilled = 0;
  let knowledgeEntriesBackfilled = 0;

  if (chunkRows.length > 0) {
    const embeddings = await generateEmbeddings(
      chunkRows.map((row) => row.content),
    );

    for (let index = 0; index < chunkRows.length; index++) {
      const embedding = embeddings[index];

      if (!embedding) {
        continue;
      }

      const row = chunkRows[index];

      await db
        .update(businessKnowledgeChunks)
        .set({
          embedding,
          embeddingModel: settings.model,
          embeddingDimensions: settings.dimensions,
          updatedAt: new Date(),
        })
        .where(eq(businessKnowledgeChunks.id, row.id));

      touchedBusinessIds.add(row.businessId);
      chunksBackfilled++;
    }
  }

  if (knowledgeRows.length > 0) {
    // Must match the write path exactly, or the entry lands in a different
    // part of the vector space than the one retrieval queries.
    const embeddings = await generateEmbeddings(
      knowledgeRows.map((row) => knowledgeEmbeddingText(row.title, row.content)),
    );

    for (let index = 0; index < knowledgeRows.length; index++) {
      const embedding = embeddings[index];

      if (!embedding) {
        continue;
      }

      const row = knowledgeRows[index];

      await db
        .update(knowledgeEntries)
        .set({
          embedding,
          embeddingModel: settings.model,
          embeddingDimensions: settings.dimensions,
          updatedAt: new Date(),
        })
        .where(eq(knowledgeEntries.id, row.id));

      touchedBusinessIds.add(row.businessId);
      knowledgeEntriesBackfilled++;
    }
  }

  // Only after the rows are committed, so a reader never gets a cache miss
  // followed by a stale null.
  for (const businessId of touchedBusinessIds) {
    invalidateKnowledgeCache(businessId);
  }

  const lastChunk = chunkRows[chunkRows.length - 1];
  const lastKnowledge = knowledgeRows[knowledgeRows.length - 1];
  const nextCursor = !hasLimit
    ? null
    : chunksMayHaveMore && lastChunk
      ? encodeBackfillCursor({ table: "chunks", afterId: lastChunk.id })
      : knowledgeMayHaveMore && lastKnowledge
        ? encodeBackfillCursor({
            table: "knowledge",
            afterId: lastKnowledge.id,
          })
        : null;

  const summary: EmbeddingBackfillSummary = {
    chunksScanned: chunkRows.length,
    chunksBackfilled,
    knowledgeEntriesScanned: knowledgeRows.length,
    knowledgeEntriesBackfilled,
    stillNull:
      chunkRows.length -
      chunksBackfilled +
      (knowledgeRows.length - knowledgeEntriesBackfilled),
    businessesTouched: touchedBusinessIds.size,
    nextCursor,
  };

  console.info(
    JSON.stringify({
      type: "embedding_backfill",
      timestamp: new Date().toISOString(),
      ...summary,
    }),
  );

  return summary;
}
