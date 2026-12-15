"use client";

/** Unified knowledge entry/file row with retry, edit, and delete affordances. */

import { useState } from "react";
import {
  BookOpen,
  FileText,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { type MotionState } from "@/hooks/use-animated-list";
import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";
import type {
  KnowledgeFileActionState,
} from "@/features/knowledge/actions-shared";
import {
  knowledgeCategoryLabels,
} from "@/features/knowledge/types";
import { cn } from "@/lib/utils";

import {
  canRetryFile,
  fileStatusConfig,
  formatBytes,
  type UnifiedKnowledgeEntry,
} from "./knowledge-manager-shared";
/*  Knowledge Entry Row                                                       */
/* -------------------------------------------------------------------------- */

export function KnowledgeEntryRow({
  entry,
  motionState,
  itemRef,
  onDelete,
  onEdit,
  onChanged,
  retryAction,
}: {
  entry: UnifiedKnowledgeEntry;
  motionState?: MotionState;
  itemRef?: (node: HTMLElement | null) => void;
  onDelete: () => void;
  onEdit: () => void;
  /** Called after a mutation so the tab reloads its data. */
  onChanged: () => void;
  retryAction: (fileId: string) => Promise<KnowledgeFileActionState>;
}) {
  const [isRetrying, setIsRetrying] = useState(false);
  const { scheduleRefresh } = useDeferredRefresh();

  const isManualEntry = entry.kind === "entry";
  const Icon = isManualEntry ? BookOpen : FileText;

  async function handleRetry() {
    if (entry.kind !== "file") return;
    setIsRetrying(true);
    try {
      await retryAction(entry.data.id);
      scheduleRefresh();
      onChanged();
    } finally {
      setIsRetrying(false);
    }
  }

  const fileStatus = entry.kind === "file" ? fileStatusConfig[entry.status] : null;
  const FileStatusIcon = fileStatus?.icon;
  const categoryLabel =
    entry.kind === "entry"
      ? knowledgeCategoryLabels[entry.category] ?? entry.category
      : null;

  return (
    <div
      ref={itemRef}
      className="motion-list-item group flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-muted/20 sm:items-center sm:gap-4 sm:px-5 sm:py-4"
      data-motion-state={motionState}
    >
      <div className="mt-0.5 rounded-lg bg-muted/60 p-2 sm:mt-0">
        <Icon className="size-4 text-muted-foreground" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-medium text-foreground">
              {entry.title}
            </p>
            {entry.kind === "entry" ? (
              <Badge variant="outline" className="shrink-0 text-xs">
                {categoryLabel}
              </Badge>
            ) : fileStatus && FileStatusIcon ? (
              <Badge
                variant={fileStatus.badgeVariant}
                className="shrink-0 text-xs gap-1"
              >
                <FileStatusIcon className={cn("size-3", fileStatus.className)} />
                {fileStatus.label}
              </Badge>
            ) : null}
          </div>

          <p className="truncate text-xs text-muted-foreground">
            {entry.kind === "entry" ? (
              entry.content
            ) : (
              <>
                {formatBytes(entry.byteSize)}
                {entry.extractedCharacterCount
                  ? ` · ${entry.extractedCharacterCount.toLocaleString()} chars extracted`
                  : null}
                {entry.failureReason ? ` · ${entry.failureReason}` : null}
              </>
            )}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {entry.kind === "file" && canRetryFile(entry.status) ? (
          <Button
            aria-label="Retry processing"
            disabled={isRetrying}
            onClick={handleRetry}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <RefreshCw
              className={cn("size-3.5", isRetrying && "animate-spin")}
            />
          </Button>
        ) : null}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              aria-label={`Actions for ${entry.title}`}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {entry.kind === "entry" ? (
              <DropdownMenuItem onSelect={onEdit}>
                <Pencil />
                Edit
              </DropdownMenuItem>
            ) : null}
            {entry.kind === "file" && canRetryFile(entry.status) ? (
              <DropdownMenuItem onSelect={handleRetry}>
                <RefreshCw />
                Retry processing
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onSelect={onDelete} variant="destructive">
              <Trash2 />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

