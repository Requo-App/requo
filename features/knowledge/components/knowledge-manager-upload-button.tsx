"use client";

/** File upload button with progress state for the knowledge tab. */

import { useRef } from "react";
import {
  FileUp,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";
import type {
  KnowledgeFileActionState,
} from "@/features/knowledge/actions-shared";
import {
  KNOWLEDGE_FILE_ACCEPT,
  KNOWLEDGE_FILE_ACCEPT_EXTENSIONS,
} from "@/features/knowledge/types";

import type { KnowledgeFileUploadAction } from "./knowledge-manager-shared";
/*  Upload File Button                                                        */
/* -------------------------------------------------------------------------- */

export function UploadFileButton({
  disabled,
  onChanged,
  uploadFileAction,
}: {
  disabled: boolean;
  /** Called after a mutation so the tab reloads its data. */
  onChanged: () => void;
  uploadFileAction: KnowledgeFileUploadAction;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { scheduleRefresh } = useDeferredRefresh();
  const [state, formAction, isPending] = useActionStateWithSonner(
    async (prevState: KnowledgeFileActionState, formData: FormData) => {
      const result = await uploadFileAction(prevState, formData);
      if (result.success) {
        scheduleRefresh();
        onChanged();
      }
      return result;
    },
    {},
  );

  return (
    <form action={formAction}>
      <input
        ref={fileInputRef}
        type="file"
        name="file"
        accept={[
          ...KNOWLEDGE_FILE_ACCEPT,
          ...KNOWLEDGE_FILE_ACCEPT_EXTENSIONS,
        ].join(",")}
        className="sr-only"
        onChange={(e) => {
          if (e.target.files?.length) {
            const form = e.target.closest("form");
            if (form) form.requestSubmit();
          }
        }}
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled || isPending}
        onClick={() => fileInputRef.current?.click()}
      >
        {isPending ? (
          <Spinner className="size-3.5" />
        ) : (
          <FileUp data-icon="inline-start" />
        )}
        Import from file
      </Button>
      {state.error ? (
        <p className="sr-only">{state.error}</p>
      ) : null}
    </form>
  );
}

/* -------------------------------------------------------------------------- */
