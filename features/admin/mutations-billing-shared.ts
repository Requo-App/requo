/** Admin billing mutation shared helpers: override defaults, admin tag revalidation, audit writer. */
import "server-only";

import {
  runAdminMutationWithAudit,
  type AdminAuditContext,
} from "@/features/admin/audit";
import {
  type AdminAction,
  type AdminTargetType,
} from "@/features/admin/constants";
import type { BillingCurrency, BillingProvider } from "@/lib/billing/types";

import { revalidateAdminDomainTags } from "./mutations-shared";

/**
 * Default provider + currency used when the admin activates a
 * subscription for a business that has no existing
 * `business_subscriptions` row. Polar + USD are the only values the
 * billing schema accepts today (see `lib/db/schema/subscriptions.ts`), and
 * the admin override surface is not the right place to prompt an admin to
 * pick a provider. If the business already has a row we prefer the row's
 * existing provider/currency so the override stays aligned with its current
 * billing setup.
 */
export const DEFAULT_OVERRIDE_PROVIDER: BillingProvider = "polar";

export const DEFAULT_OVERRIDE_CURRENCY: BillingCurrency = "USD";

/**
 * Revalidate the admin-scoped cache tags touched by a subscription
 * override. The subscription service already invalidates the user +
 * business billing tags so plan badges on owned businesses refresh;
 * we bust the whole admin domain here because plan changes ripple into
 * counts, lists, details, and the usage aggregates.
 */
export function revalidateSubscriptionAdminTags() {
  revalidateAdminDomainTags();
}

/**
 * Record a subscription override admin audit row inside its own
 * transaction so the audit write is atomic on its own. The mutation
 * callback is intentionally empty — the subscription-service call
 * already ran (and is not part of this transaction, see the module
 * comment above).
 */
export async function recordSubscriptionOverrideAudit(
  context: AdminAuditContext,
  action: AdminAction,
  targetId: string,
  metadata: Record<string, unknown>,
  targetType: AdminTargetType = "subscription",
): Promise<void> {
  await runAdminMutationWithAudit(
    context,
    {
      action,
      targetType,
      targetId,
      metadata,
    },
    async () => {
      // No DB mutation to perform here — the subscription service has
      // already written. This wrapper exists purely to keep the audit
      // insert inside `db.transaction()` so the audit row is atomic.
    },
  );
}
