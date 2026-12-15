"use client";

/** Knowledge search results tool-result card. */

import {
  BookOpen,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  BaseToolResult,
} from "@/features/assistant/types";

interface KnowledgeChunk {
  id: string;
  content: string;
  category?: string | null;
  relevanceScore?: number | null;
  fileName?: string | null;
}

export interface KnowledgeResultsResult extends BaseToolResult {
  type: "knowledge_results";
  data: {
    chunks: KnowledgeChunk[];
    query: string;
  };
}

interface KnowledgeResultsCardProps {
  result: KnowledgeResultsResult;
}

export function KnowledgeResultsCard({ result }: KnowledgeResultsCardProps) {
  const { chunks } = result.data;

  if (chunks.length === 0) {
    return (
      <Card size="sm" className="tool-result-card">
        <CardHeader>
          <div className="flex items-center gap-2">
            <BookOpen className="size-4 text-muted-foreground" />
            <CardTitle className="text-base">{result.summary}</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No knowledge found for this query.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card size="sm" className="tool-result-card">
      <CardHeader>
        <div className="flex items-center gap-2">
          <BookOpen className="size-4 text-muted-foreground" />
          <CardTitle className="text-base">{result.summary}</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex flex-col gap-2">
          {chunks.map((chunk) => (
            <div
              key={chunk.id}
              className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5"
            >
              {chunk.category && (
                <span className="meta-label block mb-1">{chunk.category}</span>
              )}
              <p className="text-sm text-foreground leading-6 line-clamp-3">
                {chunk.content}
              </p>
              {chunk.fileName && (
                <p className="mt-1 text-xs text-muted-foreground truncate">
                  {chunk.fileName}
                </p>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// CustomerListCard
// ---------------------------------------------------------------------------

