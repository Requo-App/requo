"use server";

/** Public quote response actions: customer accept/decline and accepted-quote completion. */

import { revalidatePath } from "next/cache";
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
  publicQuoteRespondRateLimit,
} from "@/features/quotes/rate-limits";
import {
  completeAcceptedQuoteForBusiness,
  respondToPublicQuoteByToken,
} from "@/features/quotes/mutations";
import {
  publicQuoteResponseSchema,
  quoteAcceptanceValidationMessages,
  } from "@/features/quotes/schemas";
import {
  getBusinessQuotePath,
  getBusinessQuotesPath,
} from "@/features/businesses/routes";
import type {
  PublicQuoteResponseActionState,
  QuoteCompletionActionState,
} from "@/features/quotes/types";

import { getQuoteMutationCacheTags } from "./actions-shared";
const initialPublicQuoteResponseState: PublicQuoteResponseActionState = {};

export async function respondToPublicQuoteAction(
  token: string,
  prevState: PublicQuoteResponseActionState = initialPublicQuoteResponseState,
  formData: FormData,
): Promise<PublicQuoteResponseActionState> {
  void prevState;

  const validationResult = publicQuoteResponseSchema.safeParse({
    response: formData.get("response"),
    message: formData.get("message"),
    signerName: formData.get("signerName"),
    confirmed: formData.get("confirmed"),
    expectedVersion: formData.get("expectedVersion"),
  });

  if (!validationResult.success) {
    return getValidationActionState(validationResult.error, "Check your response and try again.");
  }

  const allowed = await assertPublicActionRateLimit({
    action: "public-quote-respond",
    // The scope is hashed: the rate-limit ledger must never persist the raw
    // bearer token.
    scope: `quote:${hashOpaqueToken(token)}`,
    ...publicQuoteRespondRateLimit,
  });

  if (!allowed) {
    return {
      error: "We couldn't process that response right now. Please try again.",
    };
  }

  try {
    const result = await respondToPublicQuoteByToken({
      token,
      response: validationResult.data.response,
      message: validationResult.data.message,
      signerName: validationResult.data.signerName,
      confirmed: validationResult.data.confirmed,
      expectedVersion: validationResult.data.expectedVersion,
    });

    if (!result) {
      return {
        error: "This quote is unavailable.",
      };
    }

    invalidateCacheTags(
      getQuoteMutationCacheTags(
        result.businessId,
        result.quoteId,
        result.inquiryId,
      ),
    );

    if ("versionMismatch" in result && result.versionMismatch) {
      return {
        error: "This quote was updated. Please review the latest version before accepting.",
      };
    }

    if (!result.updated) {
      if (result.status === "accepted") {
        return {
          success: `Quote ${result.quoteNumber} has already been accepted.`,
          resolvedQuote: {
            status: result.status,
            customerRespondedAt: ("acceptedAt" in result && result.acceptedAt
              ? new Date(result.acceptedAt as unknown as string | Date)
              : new Date()
            ).toISOString(),
            customerResponseMessage: null,
            signerName: ("signerName" in result ? (result.signerName as string | null) : null) ?? null,
            version: ("version" in result ? (result.version as number | undefined) : undefined) ?? undefined,
          },
        };
      }

      if (result.status === "rejected") {
        return {
          success: `Quote ${result.quoteNumber} has already been declined.`,
        };
      }

      if (result.status === "expired") {
        return {
          error: "This quote has expired and can no longer be accepted online.",
        };
      }

      if (result.status === "voided") {
        return {
          error: "This quote has been voided and can no longer be accepted online.",
        };
      }

      return {
        error: "This quote is not accepting responses right now.",
      };
    }

    revalidatePath(getBusinessQuotePath(result.businessSlug, result.quoteId));
    revalidatePath(getBusinessQuotesPath(result.businessSlug));

    // Owner notifications for accepted/rejected quotes are handled natively in
    // respondToPublicQuoteByToken (in-app) and sendPushQuoteResponseEvent (push).

    if (result.notifyPushOnQuoteResponse) {
      const responseLabel =
        result.status === "accepted" ? "accepted" : "declined";

      after(async () => {
        await sendPushQuoteResponseEvent({
          businessId: result.businessId,
          businessSlug: result.businessSlug,
          quoteId: result.quoteId,
          quoteNumber: result.quoteNumber,
          customerName: result.customerName,
          responseLabel,
        }).catch((error) => {
          console.error("Failed to queue push notification for quote response.", error);
        });
      });
    }

    const respondedAt =
      "updatedAt" in result && result.updatedAt
        ? result.updatedAt
        : new Date();

    return {
      success:
        result.status === "accepted"
          ? `Quote ${result.quoteNumber} accepted. Your response has been recorded.`
          : `Quote ${result.quoteNumber} declined. Your response has been recorded.`,
      resolvedQuote: {
        status: result.status,
        customerRespondedAt: respondedAt.toISOString(),
        customerResponseMessage: result.customerResponseMessage ?? null,
        signerName: ("signerName" in result ? (result.signerName as string | null) : null) ?? null,
        acceptedAt: ("acceptedAt" in result && result.acceptedAt
          ? new Date(result.acceptedAt as unknown as string | Date).toISOString()
          : null) ?? null,
        version: ("version" in result ? (result.version as number | undefined) : undefined) ?? undefined,
      },
    };
  } catch (error) {
    console.error("Failed to record public quote response.", error);

    // The acceptance validation messages are the only errors the customer can
    // act on; anything else is an internal failure.
    if (
      error instanceof Error &&
      (error.message === quoteAcceptanceValidationMessages.signerName ||
        error.message === quoteAcceptanceValidationMessages.confirmation)
    ) {
      return { error: error.message };
    }

    return {
      error: "We couldn't save that response right now. Please try again.",
    };
  }
}

export async function completeAcceptedQuoteAction(
  quoteId: string,
  prevState: QuoteCompletionActionState,
  _formData: FormData,
): Promise<QuoteCompletionActionState> {
  void prevState;
  void _formData;

  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return {
      error: memberAccess.error,
    };
  }

  const { user, businessContext } = memberAccess;

  try {
    const result = await completeAcceptedQuoteForBusiness({
      businessId: businessContext.business.id,
      quoteId,
      actorUserId: user.id,
    });

    if (!result) {
      return {
        error: "That quote could not be found.",
      };
    }

    invalidateCacheTags(
      getQuoteMutationCacheTags(
        businessContext.business.id,
        quoteId,
        result.inquiryId,
      ),
    );

    if (!result.updated) {
      if (result.reason === "already_completed") {
        return { success: "This work is already marked completed." };
      }
      if (result.reason === "already_canceled") {
        return { error: "Canceled quotes cannot be completed." };
      }
      return {
        error: "Only accepted quotes can be marked completed.",
      };
    }

    return {
      success: `Work completed for quote ${result.quoteNumber}.`,
    };
  } catch (error) {
    console.error("Failed to complete accepted quote.", error);

    return {
      error: "We couldn't mark that work as completed right now.",
    };
  }
}

