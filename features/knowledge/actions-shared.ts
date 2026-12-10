/** Knowledge action shared state types and cache invalidation. */
import "server-only";

import { getKnowledgeCacheTags, updateCacheTags } from "@/lib/cache/business-tags";

// ---------------------------------------------------------------------------
// Action state types
// ---------------------------------------------------------------------------

export type KnowledgeEntryActionState = {
  error?: string;
  success?: string;
  fieldErrors?: {
    title?: string[];
    content?: string[];
    category?: string[];
  };
};

export type KnowledgeFileActionState = {
  error?: string;
  success?: string;
  fileId?: string;
  status?: string;
};

export type KnowledgeFileDeleteActionState = {
  error?: string;
  success?: boolean;
};

export function invalidateKnowledgeCache(businessId: string) {
  updateCacheTags(getKnowledgeCacheTags(businessId));
}
