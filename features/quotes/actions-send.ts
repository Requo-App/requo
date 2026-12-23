"use server";

/** Quote send actions: prerequisite gates, send, uncertainty acknowledgement, send-event logging, auto-follow-up stop. */

import { revalidatePath } from "next/cache";
import { after } from "next/server";

import {
  invalidateCacheTags,
} from "@/lib/cache/business-tags";
import {
  getMemberBusinessActionContext,
} from "@/lib/db/business-access";
import { env } from "@/lib/env";
import {
  checkDocumentSendConfiguration,
  checkDocumentSendQuota,
  loadDocumentMessagingContext,
} from "@/lib/email/send-prerequisites";
import {
  sendEnableQuoteAutoFollowUpEvent,
  sendPushQuoteSentEvent,
} from "@/lib/inngest/send";
import { hasFeatureAccess } from "@/lib/plans";
import { checkUsageAllowance } from "@/lib/plans/usage";
import {
  getResendSendFailureMessage,
  sendQuoteEmail,
} from "@/lib/email/transactional";
import {
  acknowledgeQuoteUncertaintyForBusiness,
  evaluateQuoteSendGates,
  logQuoteSendEvent,
  markQuoteSentForBusiness,
} from "@/features/quotes/mutations";
import { getQuoteSendPayloadForBusiness } from "@/features/quotes/queries";
import {
  getBusinessQuotesPath,
} from "@/features/businesses/routes";
import type {
  QuoteDeliveryMethod,
  QuoteSendActionState,
} from "@/features/quotes/types";
import {
  getPublicQuoteUrl,
  } from "@/features/quotes/utils";

import { getQuoteMutationCacheTags } from "./actions-shared";
const initialSendState: QuoteSendActionState = {};

export async function sendQuoteAction(
  quoteId: string,
  prevState: QuoteSendActionState = initialSendState,
  formData: FormData,
): Promise<QuoteSendActionState> {
  void prevState;

  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return {
      error: memberAccess.error,
    };
  }

  const { user, businessContext } = memberAccess;
  const deliveryMethod: QuoteDeliveryMethod =
    formData.get("deliveryMethod") === "manual" ? "manual" : "requo";

  try {
    const quote = await getQuoteSendPayloadForBusiness({
      businessId: businessContext.business.id,
      quoteId,
    });

    if (!quote) {
      return {
        error: "That quote could not be found.",
      };
    }

    if (quote.status !== "draft") {
      return {
        error: "Only draft quotes can be sent.",
      };
    }

    if (!quote.publicToken) {
      return {
        error:
          "This quote's customer link is unavailable right now, so it can't be sent.",
      };
    }

    const unpricedItems = quote.items.filter(
      (item) => item.unitPriceInCents <= 0,
    );

    if (unpricedItems.length > 0) {
      return {
        error:
          unpricedItems.length === 1
            ? "One line item still needs pricing review. Set a price before sending this quote."
            : `${unpricedItems.length} line items still need pricing review. Set a price for each one before sending this quote.`,
      };
    }

    if (
      quote.aiReadiness === "needs_confirmation" &&
      !quote.aiAcknowledgedAt
    ) {
      return {
        error:
          "Some line items use suggested prices that need your confirmation. Review the pricing and confirm it before sending this quote.",
      };
    }

    if (deliveryMethod === "requo") {
      const quotaAllowed = await checkDocumentSendQuota({
        businessId: businessContext.business.id,
        plan: businessContext.business.plan,
        dailyKey: "requoDocumentEmailsPerDay",
        monthlyKey: "requoDocumentEmailsPerMonth",
      });

      if (!quotaAllowed) {
        return {
          error:
            "You've reached this month's Requo email limit. You can still copy and share the public quote link.",
        };
      }
    }

    const messagingContext = await loadDocumentMessagingContext(
      businessContext.business.id,
    );

    if (!messagingContext) {
      return {
        error: "This business could not be loaded.",
      };
    }

    // The send gates run BEFORE the customer email: a quote the server
    // considers unsendable must never reach the customer's inbox, and the
    // public link of a still-draft quote would 404 for them.
    const sendGates = await evaluateQuoteSendGates({
      businessId: businessContext.business.id,
      quoteId: quote.id,
      actorUserId: user.id,
      inquiryId: quote.inquiryId,
      quoteNumber: quote.quoteNumber,
      quoteTotalCents: quote.totalInCents,
      validUntil: quote.validUntil,
    });

    if (sendGates.blocked) {
      return {
        error:
          sendGates.blockers[0] ?? "This quote is not ready to send yet.",
      };
    }

    const { settings: businessSettings, ownerEmails } = messagingContext;
    const publicQuoteUrl = new URL(
      getPublicQuoteUrl(quote.publicToken),
      env.BETTER_AUTH_URL,
    ).toString();

    if (deliveryMethod === "requo") {
      const configurationError = checkDocumentSendConfiguration(
        "Quote email delivery is unavailable right now. Configure email and try again.",
      );

      if (configurationError) {
        return {
          error: configurationError,
        };
      }

      await sendQuoteEmail({
        quoteId: quote.id,
        updatedAt: quote.updatedAt,
        businessName: businessContext.business.name,
        customerName: quote.customerName,
        customerEmail: quote.customerEmail,
        quoteNumber: quote.quoteNumber,
        version: quote.version,
        title: quote.title,
        publicQuoteUrl,
        currency: quote.currency,
        validUntil: quote.validUntil,
        subtotalInCents: quote.subtotalInCents,
        discountInCents: quote.discountInCents,
        taxInCents: quote.taxInCents,
        taxLabel: quote.taxLabel,
        totalInCents: quote.totalInCents,
        notes: quote.notes,
        emailSignature: businessSettings.defaultEmailSignature,
        items: quote.items,
        templateOverrides: hasFeatureAccess(
          businessContext.business.plan,
          "emailTemplates",
        )
          ? businessSettings.quoteEmailTemplate
          : null,
        replyToEmail: businessSettings.contactEmail ?? ownerEmails[0],
        businessId: businessContext.business.id,
        userId: user.id,
      });
    }

    const result = await markQuoteSentForBusiness({
      businessId: businessContext.business.id,
      quoteId,
      actorUserId: user.id,
      sendMethod: deliveryMethod,
    });

    if (!result) {
      return {
        error: "That quote could not be found.",
      };
    }

    if ("blocked" in result && result.blocked) {
      return {
        error: result.blockers[0] ?? "This quote is not ready to send yet.",
      };
    }

    if (!result.changed) {
      return {
        error: "Only active draft quotes can be sent.",
      };
    }

    // Enable auto follow-up if requested and sent via Requo email
    let autoFollowUpLimitReached = false;

    if (
      deliveryMethod === "requo" &&
      formData.get("autoFollowUp") === "on" &&
      hasFeatureAccess(businessContext.business.plan, "autoFollowUps")
    ) {
      const delayDays = Math.max(1, Math.min(14, Number(formData.get("autoFollowUpDelay")) || 3));
      const maxAttempts = Math.max(1, Math.min(5, Number(formData.get("autoFollowUpMax")) || 2));

      // Cap how many sequences may be in flight at once. The send itself still
      // succeeds; only the automatic follow-up is withheld.
      const activeAllowance = await checkUsageAllowance(
        businessContext.business.id,
        businessContext.business.plan,
        "activeAutoFollowUpsPerBusiness",
      );

      if (activeAllowance.allowed) {
        after(async () => {
          await sendEnableQuoteAutoFollowUpEvent({
            businessId: businessContext.business.id,
            quoteId,
            delayDays,
            maxAttempts,
          }).catch((error) => {
            console.error("Failed to queue auto follow-up for quote.", error);
          });
        });
      } else {
        autoFollowUpLimitReached = true;
      }
    }

    if (businessSettings.notifyPushOnQuoteSent) {
      after(async () => {
        await sendPushQuoteSentEvent({
          businessId: businessContext.business.id,
          businessSlug: businessContext.business.slug,
          quoteId: quote.id,
          quoteNumber: result.quoteNumber,
          customerName: quote.customerName,
        }).catch((error) => {
          console.error("Failed to queue push notification for quote sent.", error);
        });
      });
    }

    invalidateCacheTags(
      getQuoteMutationCacheTags(
        businessContext.business.id,
        quoteId,
        result.inquiryId,
      ),
    );

    // Quote links carry a public cache header so customers can read them
    // quickly. `revalidatePath` clears the Next.js server cache for the route,
    // but the CDN copy (`/quote/:path*`, `s-maxage=60`,
    // `stale-while-revalidate=300` in next.config.ts) can keep serving a
    // cached draft 404 until its TTL expires. That ~60s window is accepted:
    // the page is request-time rendered on the next origin fetch, and there is
    // no CDN purge hook in this deployment.
    revalidatePath(getBusinessQuotesPath(businessContext.business.slug));
    revalidatePath(getPublicQuoteUrl(quote.publicToken));

    return {
      success:
        deliveryMethod === "manual"
          ? `Quote ${result.quoteNumber} marked as sent after manual delivery.`
          : autoFollowUpLimitReached
            ? `Quote ${result.quoteNumber} sent to ${quote.customerEmail}. Auto follow-up wasn't enabled because you've reached your plan's limit for active auto follow-ups.`
            : `Quote ${result.quoteNumber} sent to ${quote.customerEmail}.`,
    };
  } catch (error) {
    console.error("Failed to send quote email.", error);

    return {
      error:
        getResendSendFailureMessage(error) ??
        "We couldn't send that quote right now.",
    };
  }
}

/**
 * Records the owner's explicit acknowledgement that AI-suggested pricing was
 * reviewed and accepted. Unlocks sending for `needs_confirmation` quotes.
 */
export async function acknowledgeQuoteUncertaintyAction(
  quoteId: string,
  _prevState: QuoteSendActionState = initialSendState,
  _formData: FormData,
): Promise<QuoteSendActionState> {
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
    const result = await acknowledgeQuoteUncertaintyForBusiness({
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
        error: "Only draft quotes can be confirmed for sending.",
      };
    }

    if (!result.updated) {
      return {
        error: "This quote has no suggested pricing waiting for confirmation.",
      };
    }

    invalidateCacheTags(
      getQuoteMutationCacheTags(businessContext.business.id, quoteId),
    );

    return {
      success: "Pricing reviewed and confirmed. You can send the quote now.",
    };
  } catch (error) {
    console.error("Failed to acknowledge quote pricing.", error);

    return {
      error: "We couldn't confirm the pricing right now. Try again.",
    };
  }
}

export async function logQuoteSendEventAction(
  quoteId: string,
  eventType: string,
  channel?: string,
): Promise<{ error?: string }> {
  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return { error: memberAccess.error };
  }

  const { user, businessContext } = memberAccess;

  try {
    await logQuoteSendEvent({
      businessId: businessContext.business.id,
      quoteId,
      inquiryId: null,
      actorUserId: user.id,
      eventType,
      channel,
    });

    invalidateCacheTags(
      getQuoteMutationCacheTags(businessContext.business.id, quoteId),
    );

    return {};
  } catch (error) {
    console.error("Failed to log quote send event.", error);

    return { error: "We couldn't log that action right now." };
  }
}

export async function stopAutoFollowUpAction(
  quoteId: string,
): Promise<{ error?: string; success?: string }> {
  const memberAccess = await getMemberBusinessActionContext();

  if (!memberAccess.ok) {
    return { error: memberAccess.error };
  }

  const { businessContext } = memberAccess;

  try {
    const { stopAutoFollowUpForQuote } = await import(
      "@/features/quotes/mutations"
    );
    await stopAutoFollowUpForQuote({
      businessId: businessContext.business.id,
      quoteId,
    });

    invalidateCacheTags(
      getQuoteMutationCacheTags(businessContext.business.id, quoteId),
    );

    return { success: "Auto follow-up stopped." };
  } catch (error) {
    console.error("Failed to stop auto follow-up.", error);
    return { error: "Couldn't stop auto follow-up right now." };
  }
}

