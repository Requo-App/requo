/** Knowledge file actions: upload, delete, retry processing. */
"use server";

import {
  KNOWLEDGE_FILE_MAX_BYTES,
} from "@/features/knowledge/types";
import {
  knowledgeFileUploadSchema,
} from "@/features/knowledge/schemas";
import { processKnowledgeFile, deleteKnowledgeFileForBusiness, KNOWLEDGE_FILES_BUCKET } from "@/features/knowledge/processing";
import {
  countBusinessKnowledgeSources,
  createKnowledgeFileRow,
  deleteKnowledgeFileRow,
  getKnowledgeFileIdForBusiness,
  runKnowledgeFileTransaction,
} from "@/features/knowledge/queries";
import { getBusinessActionContext } from "@/lib/db/business-access";
import { hasFeatureAccess } from "@/lib/plans";
import { getUsageLimit } from "@/lib/plans/usage-limits";
import { getObjectStorage } from "@/lib/storage";
import { getFileExtension, resolveSafeContentType } from "@/lib/files";
import { KNOWLEDGE_FILE_ACCEPT } from "@/features/knowledge/types";
import { inngestEvents } from "@/lib/inngest/events";
import { getJobsDriver } from "@/lib/deployment";
import { enqueueEvent, enqueueJob } from "@/lib/jobs/queue";
import { newEntityId } from "@/lib/ids";
import { firstString } from "@/lib/zod-helpers";
import {
  invalidateKnowledgeCache,
  type KnowledgeFileActionState,
  type KnowledgeFileDeleteActionState,
} from "./actions-shared";

const KNOWLEDGE_EXTENSION_TO_MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".csv": "text/csv",
  ".txt": "text/plain",
  ".md": "text/markdown",
  ".markdown": "text/markdown",
};

const KNOWLEDGE_ALLOWED_MIME_TYPES: readonly string[] = KNOWLEDGE_FILE_ACCEPT;

function isPdfMagicBytes(content: ArrayBuffer | Uint8Array): boolean {
  const bytes =
    content instanceof Uint8Array
      ? content
      : new Uint8Array(content.slice(0, 5));
  const head = bytes.slice(0, 5);
  return (
    head.length >= 4 &&
    head[0] === 0x25 && // %
    head[1] === 0x50 && // P
    head[2] === 0x44 && // D
    head[3] === 0x46 // F
  );
}

function looksLikeHtmlOrSvg(content: ArrayBuffer | Uint8Array): boolean {
  const bytes =
    content instanceof Uint8Array ? content : new Uint8Array(content);
  const sample = Buffer.from(bytes.slice(0, 512)).toString("utf8").trimStart().toLowerCase();
  return (
    sample.startsWith("<!doctype html") ||
    sample.startsWith("<html") ||
    sample.startsWith("<script") ||
    sample.startsWith("<svg")
  );
}

export async function uploadKnowledgeFileAction(
  businessSlug: string,
  prevState: KnowledgeFileActionState,
  formData: FormData,
): Promise<KnowledgeFileActionState> {
  void prevState;

  const actionContext = await getBusinessActionContext({
    businessSlug,
    minimumRole: "staff",
    requireActiveBusiness: true,
    unauthorizedMessage: "You do not have access to that business action.",
  });

  if (!actionContext.ok) {
    return { error: actionContext.error };
  }

  if (
    !hasFeatureAccess(
      actionContext.businessContext.business.plan,
      "knowledgeBase",
    )
  ) {
    return { error: "Your plan does not include a knowledge base." };
  }

  const file = firstString(formData.get("file"));

  if (!(file instanceof File)) {
    return { error: "Choose a file to upload." };
  }

  if (file.size > KNOWLEDGE_FILE_MAX_BYTES) {
    return { error: "Files must be 5 MB or smaller." };
  }

  const parsed = knowledgeFileUploadSchema.safeParse({
    fileName: file.name,
    mimeType: file.type,
    byteSize: file.size,
    content: await file.arrayBuffer(),
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return { error: firstIssue?.message ?? "Check the file and try again." };
  }

  // Validate by final extension only (anchored, case-insensitive).
  // Rejects double extensions like `evil.pdf.exe` because the final
  // extension `.exe` is not allowlisted.
  const finalExtension = getFileExtension(parsed.data.fileName);

  if (!finalExtension || !(finalExtension in KNOWLEDGE_EXTENSION_TO_MIME)) {
    return {
      error: "This file type is not supported. Use PDF, CSV, TXT, or Markdown.",
    };
  }

  // Derive storage content type from the extension, never from client MIME.
  const safeContentType = resolveSafeContentType(
    { name: parsed.data.fileName, type: parsed.data.mimeType },
    {
      extensionToMimeType: KNOWLEDGE_EXTENSION_TO_MIME,
      allowedMimeTypes: KNOWLEDGE_ALLOWED_MIME_TYPES,
      fallback: "application/octet-stream",
    },
  );

  // Magic-byte / content sniffing: PDFs must start with %PDF; text types
  // must not be disguised HTML/SVG/script payloads.
  if (finalExtension === ".pdf") {
    if (!isPdfMagicBytes(parsed.data.content)) {
      return {
        error: "That file does not look like a valid PDF.",
      };
    }
  } else if (looksLikeHtmlOrSvg(parsed.data.content)) {
    return {
      error: "HTML files are not supported. Use PDF, CSV, TXT, or Markdown.",
    };
  }

  const businessId = actionContext.businessContext.business.id;
  const plan = actionContext.businessContext.business.plan;
  const limit = getUsageLimit(plan, "knowledgeSourcesPerBusiness");

  if (limit !== null) {
    const current = await countBusinessKnowledgeSources(businessId);
    if (current >= limit) {
      return {
        error: `This plan supports ${limit} knowledge sources. Remove a source or upgrade to add another.`,
      };
    }
  }

  const fileId = newEntityId();
  const extension = finalExtension;
  const storagePath = `${businessId}/${fileId}${extension.toLowerCase()}`;
  const knowledgeJobPayload = { businessId, fileId };

  try {
    await getObjectStorage().put({
      bucket: KNOWLEDGE_FILES_BUCKET,
      path: storagePath,
      body: new Uint8Array(parsed.data.content),
      contentType: safeContentType,
    });

    let queued = false;
    try {
      await runKnowledgeFileTransaction(async (tx) => {
        await createKnowledgeFileRow(
          {
            id: fileId,
            businessId,
            originalFileName: parsed.data.fileName,
            storagePath,
            mimeType: safeContentType,
            byteSize: parsed.data.byteSize,
          },
          tx,
        );

        // PostgreSQL jobs enqueue in the same transaction as the row. Cloud
        // keeps Inngest, which cannot join a database transaction and is sent
        // after commit below.
        if (getJobsDriver() === "postgres") {
          await enqueueJob("knowledge-file-uploaded", knowledgeJobPayload, { tx });
          queued = true;
        }
      });
    } catch (error) {
      console.error("Failed to create knowledge file row.", error);
      try {
        await getObjectStorage().delete({
          bucket: KNOWLEDGE_FILES_BUCKET,
          path: storagePath,
        });
      } catch {
        // Ignore cleanup failures.
      }
      try {
        await deleteKnowledgeFileRow(fileId, businessId);
      } catch (cleanupError) {
        console.error(
          "Failed to remove the orphaned knowledge file row.",
          cleanupError,
        );
      }
      return { error: "We couldn't upload that file right now." };
    }

    if (!queued) {
      try {
        await enqueueEvent(
          inngestEvents.knowledgeFileUploaded,
          knowledgeJobPayload,
        );
        queued = true;
      } catch (error) {
        // Keep the row and stored object: the scheduled pending-file recovery
        // job retries processing once the queue is reachable again.
        console.error(
          "Failed to queue knowledge file processing; recovery will retry.",
          error,
        );
      }
    }

    invalidateKnowledgeCache(businessId);

    return {
      success: queued
        ? "File uploaded and processing will start shortly."
        : "File uploaded. Processing will retry shortly.",
      fileId,
      status: "pending",
    };
  } catch (error) {
    console.error("Failed to upload knowledge file.", error);
    return { error: "We couldn't upload that file right now." };
  }
}

export async function deleteKnowledgeFileAction(
  businessSlug: string,
  fileId: string,
): Promise<KnowledgeFileDeleteActionState> {
  const actionContext = await getBusinessActionContext({
    businessSlug,
    minimumRole: "staff",
    requireActiveBusiness: true,
    unauthorizedMessage: "You do not have access to that business action.",
  });

  if (!actionContext.ok) {
    return { error: actionContext.error };
  }

  try {
    const result = await deleteKnowledgeFileForBusiness({
      businessId: actionContext.businessContext.business.id,
      fileId,
    });

    if (!result) {
      return { error: "That file could not be found." };
    }

    return { success: true };
  } catch (error) {
    console.error("Failed to delete knowledge file.", error);
    return { error: "We couldn't delete that file right now." };
  }
}

export async function retryKnowledgeFileAction(
  businessSlug: string,
  fileId: string,
): Promise<KnowledgeFileActionState> {
  const actionContext = await getBusinessActionContext({
    businessSlug,
    minimumRole: "staff",
    requireActiveBusiness: true,
    unauthorizedMessage: "You do not have access to that business action.",
  });

  if (!actionContext.ok) {
    return { error: actionContext.error };
  }

  const businessId = actionContext.businessContext.business.id;

  const foundFileId = await getKnowledgeFileIdForBusiness(fileId, businessId);

  if (!foundFileId) {
    return { error: "That file could not be found." };
  }

  try {
    const result = await processKnowledgeFile({ businessId, fileId });

    if (!result.ok) {
      return { error: result.failureReason };
    }

    invalidateKnowledgeCache(businessId);

    return { success: "File processed successfully.", fileId, status: "ready" };
  } catch (error) {
    console.error("Failed to retry knowledge file processing.", error);
    return { error: "We couldn't process that file right now." };
  }
}

