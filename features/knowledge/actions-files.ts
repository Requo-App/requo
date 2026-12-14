/** Knowledge file actions: upload, delete, retry processing. */
"use server";

import { and, eq } from "drizzle-orm";

import {
  KNOWLEDGE_FILE_MAX_BYTES,
} from "@/features/knowledge/types";
import {
  knowledgeFileUploadSchema,
} from "@/features/knowledge/schemas";
import { processKnowledgeFile, deleteKnowledgeFileForBusiness, KNOWLEDGE_FILES_BUCKET } from "@/features/knowledge/processing";
import { countBusinessKnowledgeSources } from "@/features/knowledge/queries";
import { getBusinessActionContext } from "@/lib/db/business-access";
import { hasFeatureAccess } from "@/lib/plans";
import { getUsageLimit } from "@/lib/plans/usage-limits";
import { getObjectStorage } from "@/lib/storage";
import { getFileExtension, resolveSafeContentType } from "@/lib/files";
import { KNOWLEDGE_FILE_ACCEPT } from "@/features/knowledge/types";
import { db } from "@/lib/db/client";
import { businessKnowledgeFiles } from "@/lib/db/schema";
import { inngest } from "@/lib/inngest/client";
import { inngestEvents } from "@/lib/inngest/events";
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

  try {
    await getObjectStorage().put({
      bucket: KNOWLEDGE_FILES_BUCKET,
      path: storagePath,
      body: new Uint8Array(parsed.data.content),
      contentType: safeContentType,
    });

    await db.insert(businessKnowledgeFiles).values({
      id: fileId,
      businessId,
      originalFileName: parsed.data.fileName,
      storagePath,
      mimeType: safeContentType,
      byteSize: parsed.data.byteSize,
      status: "pending",
    });

    invalidateKnowledgeCache(businessId);

    // Fire-and-forget processing; failures surface as file status.
    await inngest.send({
      name: inngestEvents.knowledgeFileUploaded,
      data: { businessId, fileId },
    });
  } catch (error) {
    console.error("Failed to create knowledge file row.", error);

    // Best-effort cleanup of the uploaded object.
    try {
      await getObjectStorage().delete({
        bucket: KNOWLEDGE_FILES_BUCKET,
        path: storagePath,
      });
    } catch {
      // Ignore cleanup failures.
    }

    // The row has to go too. Leaving it behind left a "pending" file whose
    // object was gone: it could never process, the UI offered no retry, and
    // it permanently consumed one of the plan's knowledge-source slots.
    try {
      await db
        .delete(businessKnowledgeFiles)
        .where(
          and(
            eq(businessKnowledgeFiles.id, fileId),
            eq(businessKnowledgeFiles.businessId, businessId),
          ),
        );
    } catch (cleanupError) {
      console.error(
        "Failed to remove the orphaned knowledge file row.",
        cleanupError,
      );
    }

    return { error: "We couldn't upload that file right now." };
  }

  return {
    success: "File uploaded and processing will start shortly.",
    fileId,
    status: "pending",
  };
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

  const [fileRow] = await db
    .select({ id: businessKnowledgeFiles.id })
    .from(businessKnowledgeFiles)
    .where(
      and(
        eq(businessKnowledgeFiles.id, fileId),
        eq(businessKnowledgeFiles.businessId, businessId),
      ),
    )
    .limit(1);

  if (!fileRow) {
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

