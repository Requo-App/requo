import "server-only";

import { and, asc, eq, isNull, ne, or, type AnyColumn } from "drizzle-orm";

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
};

const EMPTY_SUMMARY: EmbeddingBackfillSummary = {
  chunksScanned: 0,
  chunksBackfilled: 0,
  knowledgeEntriesScanned: 0,
  knowledgeEntriesBackfilled: 0,
  stillNull: 0,
  businessesTouched: 0,
};

export async function backfillMissingEmbeddings(): Promise<EmbeddingBackfillSummary> {
  const settings = getEmbeddingSettings();
  if (!isAiProviderConfigured(settings.providerId)) {
    return { ...EMPTY_SUMMARY, skipped: "gemini-not-configured" };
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

  const [chunkRows, knowledgeRows] = await Promise.all([
    db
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
      .where(
        and(
          mismatched(
            businessKnowledgeChunks.embeddingModel,
            businessKnowledgeChunks.embeddingDimensions,
          ),
          // Only files that finished processing — a failed upload has no
          // trustworthy text to embed.
          eq(businessKnowledgeFiles.status, "ready"),
        ),
      )
      // Ordered by creation, not by the timestamp the job itself updates.
      // Ordering by `updatedAt` re-selected the rows that failed to embed
      // first, forever: the same poison rows were retried every hour and
      // everything behind them was never repaired.
      .orderBy(asc(businessKnowledgeChunks.createdAt))
      .limit(EMBEDDING_BACKFILL_BATCH_SIZE),
    db
      .select({
        id: knowledgeEntries.id,
        businessId: knowledgeEntries.businessId,
        title: knowledgeEntries.title,
        content: knowledgeEntries.content,
      })
      .from(knowledgeEntries)
      .where(
        mismatched(knowledgeEntries.embeddingModel, knowledgeEntries.embeddingDimensions),
      )
      .orderBy(asc(knowledgeEntries.createdAt))
      .limit(EMBEDDING_BACKFILL_BATCH_SIZE),
  ]);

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
