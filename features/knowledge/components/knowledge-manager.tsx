"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  FileText,
  Layers,
  Plus,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DashboardEmptyState } from "@/components/shared/dashboard-layout";
import { useAnimatedList } from "@/hooks/use-animated-list";
import type {
  KnowledgeFileActionState,
} from "@/features/knowledge/actions";
import type {
  KnowledgeRow,
} from "@/features/knowledge/types";

import { StatCard } from "./knowledge-manager-stats";
import { KnowledgeEntryRow } from "./knowledge-manager-entry-row";
import { UploadFileButton } from "./knowledge-manager-upload-button";
import { AddKnowledgeEntryDialog } from "./knowledge-manager-add-dialog";
import { EditKnowledgeEntryDialog } from "./knowledge-manager-edit-dialog";
import { DeleteConfirmDialog } from "./knowledge-manager-delete-dialog";
import {
  type FilterTab,
  type KnowledgeEntryDeleteAction,
  type KnowledgeEntryFormAction,
  type KnowledgeEntryUpdateFormAction,
  type KnowledgeFileDeleteAction,
  type KnowledgeFileUploadAction,
  type KnowledgePayload,
  type UnifiedKnowledgeEntry,
} from "./knowledge-manager-shared";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

export type KnowledgeManagerProps = {
  /**
   * The business whose knowledge base this is. The data is fetched when the
   * tab is opened: rendering the tab with the rest of the settings page ran
   * its three queries on every visit, even for owners who only ever looked
   * at the Assistant tab.
   */
  businessSlug: string;
  createEntryAction: KnowledgeEntryFormAction;
  updateEntryAction: KnowledgeEntryUpdateFormAction;
  deleteEntryAction: KnowledgeEntryDeleteAction;
  uploadFileAction: KnowledgeFileUploadAction;
  deleteFileAction: KnowledgeFileDeleteAction;
  retryFileAction: (fileId: string) => Promise<KnowledgeFileActionState>;
};

export function KnowledgeManager({
  businessSlug,
  createEntryAction,
  updateEntryAction,
  deleteEntryAction,
  uploadFileAction,
  deleteFileAction,
  retryFileAction,
}: KnowledgeManagerProps) {
  const [filter, setFilter] = useState<FilterTab>("all");
  const [addEntryOpen, setAddEntryOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<KnowledgeRow | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<UnifiedKnowledgeEntry | null>(null);
  const [data, setData] = useState<KnowledgePayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/business/knowledge?businessSlug=${encodeURIComponent(businessSlug)}`,
      );

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setLoadError(body?.error ?? "Could not load the knowledge base.");
        return;
      }

      const body = (await response.json()) as KnowledgePayload;
      setData(body);
      setLoadError(null);
    } catch {
      setLoadError("Could not load the knowledge base.");
    }
  }, [businessSlug]);

  useEffect(() => {
    // Loading the tab's data when it is opened.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  const entries = useMemo(() => data?.entries ?? [], [data]);
  const knowledgeFiles = useMemo(
    () => data?.knowledgeFiles ?? [],
    [data],
  );
  const sourceLimit = data?.sourceLimit ?? null;
  const sourceCount = data?.sourceCount ?? 0;

  const atLimit = sourceLimit !== null && sourceCount >= sourceLimit;
  const knowledgeCount = entries.length;
  const fileCount = knowledgeFiles.length;

  const allEntries = useMemo<UnifiedKnowledgeEntry[]>(() => {
    const knowledgeItems: UnifiedKnowledgeEntry[] = entries.map((m) => ({
      id: m.id,
      kind: "entry",
      title: m.title,
      category: m.category,
      content: m.content,
      createdAt: m.createdAt,
      data: m,
    }));

    const fileItems: UnifiedKnowledgeEntry[] = knowledgeFiles.map((f) => ({
      id: f.id,
      kind: "file",
      title: f.originalFileName,
      byteSize: f.byteSize,
      mimeType: f.mimeType,
      status: f.status,
      extractedCharacterCount: f.extractedCharacterCount,
      failureReason: f.failureReason,
      createdAt: f.createdAt,
      data: f,
    }));

    return [...knowledgeItems, ...fileItems].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [entries, knowledgeFiles]);

  const filtered = useMemo(() => {
    if (filter === "all") return allEntries;
    return allEntries.filter((e) => e.kind === filter);
  }, [allEntries, filter]);

  const { items: animatedFiltered, getMotionState, getItemRef, removeItem } =
    useAnimatedList(filtered);

  return (
    <div className="mx-auto flex w-full max-w-xl min-w-0 flex-col gap-10">
      {loadError ? (
        <div
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive-ink"
          role="alert"
        >
          {loadError}
        </div>
      ) : null}

      {/* Stats summary matching products page */}
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          icon={BookOpen}
          label="Manual entries"
          value={knowledgeCount}
          description="Rules, FAQs & instructions"
        />
        <StatCard
          icon={FileText}
          label="Knowledge files"
          value={fileCount}
          description="PDFs, CSVs & text files"
        />
        <StatCard
          icon={Layers}
          label="Plan usage"
          value={`${sourceCount}/${sourceLimit ?? "∞"}`}
          description={atLimit ? "Limit reached" : "Sources indexed"}
        />
      </div>

      {/* Toolbar: tabs + action buttons matching products page */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={filter}
          onValueChange={(value) => setFilter(value as FilterTab)}
        >
          <TabsList>
            <TabsTrigger value="all">
              All <span className="ml-1.5 text-muted-foreground">{allEntries.length}</span>
            </TabsTrigger>
            <TabsTrigger value="entry">
              Notes <span className="ml-1.5 text-muted-foreground">{knowledgeCount}</span>
            </TabsTrigger>
            <TabsTrigger value="file">
              Files <span className="ml-1.5 text-muted-foreground">{fileCount}</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          <UploadFileButton
            disabled={atLimit}
            onChanged={() => void reload()}
            uploadFileAction={uploadFileAction}
          />
          <Button
            disabled={atLimit}
            onClick={() => setAddEntryOpen(true)}
            size="sm"
            type="button"
          >
            <Plus data-icon="inline-start" />
            New
          </Button>
        </div>
      </div>

      {/* Unified entries list */}
      {filtered.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-border/75">
          <div className="divide-y divide-border/60">
            {animatedFiltered.map((entry) => (
              <KnowledgeEntryRow
                entry={entry}
                key={entry.id}
                motionState={getMotionState(entry.id)}
                itemRef={getItemRef(entry.id)}
                onDelete={() => setDeleteTarget(entry)}
                onEdit={() => {
                  if (entry.kind === "entry") {
                    setEditingEntry(entry.data);
                  }
                }}
                onChanged={() => void reload()}
                retryAction={retryFileAction}
              />
            ))}
          </div>
        </div>
      ) : (
        <DashboardEmptyState
          description={
            filter === "file"
              ? "Upload PDFs, CSVs, or text files to give AI detailed reference material."
              : filter === "entry"
                ? "Add business rules, FAQs, or pricing guidelines for AI to reference."
                : "Add your first manual note or upload a file to give AI business context."
          }
          icon={filter === "file" ? FileText : BookOpen}
          title={
            filter === "file"
              ? "No files uploaded yet"
              : filter === "entry"
                ? "No manual entries yet"
                : "No knowledge sources yet"
          }
          variant="section"
        />
      )}

      {/* Add entry dialog */}
      <AddKnowledgeEntryDialog
        createAction={createEntryAction}
        onChanged={() => void reload()}
        onOpenChange={setAddEntryOpen}
        open={addEntryOpen}
      />

      {/* Edit entry dialog */}
      {editingEntry ? (
        <EditKnowledgeEntryDialog
          entry={editingEntry}
          onChanged={() => void reload()}
          onOpenChange={(open) => {
            if (!open) setEditingEntry(null);
          }}
          open={editingEntry !== null}
          updateAction={updateEntryAction}
        />
      ) : null}

      {/* Delete confirmation */}
      <DeleteConfirmDialog
        deleteEntryAction={deleteEntryAction}
        deleteFileAction={deleteFileAction}
        entry={deleteTarget}
        onChanged={() => void reload()}
        onClose={() => setDeleteTarget(null)}
        onOptimisticRemove={removeItem}
      />
    </div>
  );
}

export type { UnifiedKnowledgeEntry } from "./knowledge-manager-shared";
