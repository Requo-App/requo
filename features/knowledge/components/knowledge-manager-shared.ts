"use client";

/** Shared types and helpers for the knowledge manager tab. */

import {
  AlertTriangle,
  CheckCircle,
  Clock,
} from "lucide-react";

import { Spinner } from "@/components/ui/spinner";
import type {
  KnowledgeFileActionState,
  KnowledgeFileDeleteActionState,
  KnowledgeEntryActionState,
} from "@/features/knowledge/actions-shared";
import type {
  KnowledgeCategory,
  KnowledgeFileRow,
  KnowledgeFileStatus,
  KnowledgeRow,
} from "@/features/knowledge/types";

export type KnowledgeEntryFormAction = (
  prevState: KnowledgeEntryActionState,
  formData: FormData,
) => Promise<KnowledgeEntryActionState>;

export type KnowledgeFileUploadAction = (
  prevState: KnowledgeFileActionState,
  formData: FormData,
) => Promise<KnowledgeFileActionState>;

export type KnowledgeFileDeleteAction = (
  fileId: string,
) => Promise<KnowledgeFileDeleteActionState>;

export type KnowledgeEntryDeleteAction = (
  knowledgeEntryId: string,
) => Promise<KnowledgeEntryActionState>;

export type KnowledgeEntryUpdateFormAction = (
  knowledgeEntryId: string,
  prevState: KnowledgeEntryActionState,
  formData: FormData,
) => Promise<KnowledgeEntryActionState>;

export type UnifiedKnowledgeEntry =
  | {
      id: string;
      kind: "entry";
      title: string;
      category: KnowledgeCategory;
      content: string;
      createdAt: Date;
      data: KnowledgeRow;
    }
  | {
      id: string;
      kind: "file";
      title: string;
      byteSize: number;
      mimeType: string;
      status: KnowledgeFileStatus;
      extractedCharacterCount: number | null;
      failureReason: string | null;
      createdAt: Date;
      data: KnowledgeFileRow;
    };

export type FilterTab = "all" | "entry" | "file";

/** The knowledge payload the tab loads from its route. */
export type KnowledgePayload = {
  entries: KnowledgeRow[];
  knowledgeFiles: KnowledgeFileRow[];
  sourceCount: number;
  sourceLimit: number | null;
};

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function canRetryFile(status: KnowledgeFileStatus): boolean {
  return status === "failed" || status === "processing";
}

export const fileStatusConfig = {
  pending: {
    label: "Pending",
    icon: Clock,
    className: "text-muted-foreground",
    badgeVariant: "secondary" as const,
  },
  processing: {
    label: "Processing",
    icon: Spinner,
    className: "text-info-ink",
    badgeVariant: "secondary" as const,
  },
  ready: {
    label: "Ready",
    icon: CheckCircle,
    className: "text-success-ink",
    badgeVariant: "secondary" as const,
  },
  failed: {
    label: "Failed",
    icon: AlertTriangle,
    className: "text-destructive-ink",
    badgeVariant: "destructive" as const,
  },
} as const;
