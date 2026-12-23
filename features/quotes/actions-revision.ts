"use server";

/** Public revision-request and owner revise actions. */

import { after } from "next/server";

import {
  getValidationActionState,
} from "@/lib/action-state";
import {
  invalidateCacheTags,
} from "@/lib/cache/business-tags";
import {
  getMemberBusinessActionContext,
} from "@/lib/db/business-access";
import {
  sendPushQuoteResponseEvent,
} from "@/lib/inngest/send";
import { assertPublicActionRateLimit } from "@/lib/rate-limit/redis-rate-limiter";
import { hashOpaqueToken } from "@/lib/security/tokens";
import {
  publicQuoteRevisionRateLimit,
} from "@/features/quotes/rate-limits";
import type {
  QuoteRecordActionState,
} from "@/features/quotes/types";

import { getQuoteMutationCacheTags } from "./actions-shared";

import {
  publicQuoteRevisionRequestSchema,
} from "@/features/quotes/schemas";
import {
  archiveQuoteVersionAndRevise,
  requestQuoteRevisionByToken,
} from "@/features/quotes/mutations";
import type { PublicQuoteRevisionRequestActionState } from "@/features/quotes/types";

const initialRevisionRequestState: PublicQuoteRevisionRequestActionState = {};

export async function requestQuoteRevisionAction(
  token: string,
  prevState: PublicQuoteRevisionRequestActionState = initialRevisionRequestState,
  formData: FormData,
): Promise<PublicQuoteRevisionRequestActionState> {
  void prevState;

  const validationResult = publicQuoteRevisionRequestSchema.safeParse({
    message: formData.get("message"),
    itemComments: formData.get("itemComments"),
  });

  if (!validationResult.success) {
    return getValidationActionState(validationResult.error, "Check your request and try again.");
  }

  const allowed = await assertPublicActionRateLimit({
    action: "public-quote-revision",
    // The scope is hashed: the rate-limit ledger must never persist the raw
    // bearer token.
    scope: `quote:${hashOpaqueToken(token)}`,
    ...publicQuoteRevisionRateLimit,
  });

  if (!allowed) {
    return {
      error: "Too many revision requests. Please try again later.",
    };
  }

  try {
    const result = await requestQuoteRevisionByToken({
      token,
      message: validationResult.data.message,
      itemComments: validationResult.data.itemComments ?? [],
    });

    if (!result) {
      return {
        error: "This quote is unavailable.",
      };
    }

    if (!result.updated) {
      return {
        error: "This quote is not accepting revision requests right now.",
      };
    }

    invalidateCacheTags(
      getQuoteMutationCacheTags(
        result.businessId,
        result.quoteId,
        result.inquiryId,
      ),
    );

    if (result.notifyPushOnQuoteResponse) {
      after(async () => {
        await sendPushQuoteResponseEvent({
          businessId: result.businessId,
          businessSlug: result.businessSlug,
          quoteId: result.quoteId,
          quoteNumber: result.quoteNumber,
          customerName: result.customerName,
          responseLabel: "revision requested",
        }).catch((error) => {
          console.error("Failed to queue push notification for revision request.", error);
        });
      });
    }

    return {
      success: "Your revision request has been sent. The business will review your feedback.",
    };
  } catch (error) {
    console.error("Failed to request quote revision.", error);

    return {
      error: "We couldn't submit that revision request right now. Please try again.",
    };
  }
}

// ---------------------------------------------------------------------------
// Dashboard: Revise Quote (archive current version and bump)
// ---------------------------------------------------------------------------

export async function reviseQuoteAction(
  quoteId: string,
  _prevState: QuoteRecordActionState,
  _formData: FormData,
): Promise<QuoteRecordActionState> {
  void _prevState;
  void _formData;

  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return {
      error: memberAccess.error,
    };
  }

  const { user, businessContext } = memberAccess;

  try {
    const result = await archiveQuoteVersionAndRevise({
      businessId: businessContext.business.id,
      quoteId,
      actorUserId: user.id,
    });

    if (!result) {
      return {
        error: "That quote could not be found.",
      };
    }

    if (result.locked) {
      return {
        error: "This quote cannot be revised in its current state.",
      };
    }

    invalidateCacheTags(
      getQuoteMutationCacheTags(
        businessContext.business.id,
        quoteId,
        result.inquiryId,
      ),
    );

    return {
      success: `Quote moved to v${result.newVersion}. Edit and re-send when ready.`,
    };
  } catch (error) {
    console.error("Failed to revise quote.", error);

    return {
      error: "We couldn't create the new revision right now.",
    };
  }
}

// ---------------------------------------------------------------------------
// Bulk Action Server Actions
// ---------------------------------------------------------------------------

