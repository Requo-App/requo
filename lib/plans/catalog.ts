/**
 * Public-safe plan catalog and pricing comparison data.
 *
 * This module contains only customer-facing metadata. Numeric limits and
 * prices are derived from the canonical plan helpers (`lib/plans/usage-limits.ts`
 * and `lib/billing/plans.ts`) so the public pricing page, the in-app plan
 * selection sheet, and the upgrade-success UI all agree exactly.
 *
 * Client-safe: no server-only imports.
 */

import type { PlanTier } from "@/lib/plans/plans";
import { getProTrialDays } from "@/lib/plans/plans";
import {
  formatUsageLimitValue,
  getUsageLimit,
  type UsageLimitKey,
} from "@/lib/plans/usage-limits";

export type PlanCatalogEntry = {
  id: PlanTier;
  label: string;
  audience: string;
  description: string;
  highlights: readonly string[];
};

/** Canonical trial copy shared by the pricing page, plan sheet, and docs. */
export function getProTrialSummary(): string {
  return `One-time ${getProTrialDays()}-day Pro trial, no card required`;
}

export function getPlanCatalog(): Record<PlanTier, PlanCatalogEntry> {
  const trialDays = getProTrialDays();
  return {
    free: {
      id: "free",
      label: "Free",
      audience: "Solo owners",
      description:
        "Run the complete inquiry-to-payment workflow for one service business.",
      highlights: [
        "Complete inquiry → quote → invoice → payment workflow",
        "Unlimited inquiries, quotes, invoices, and manual payments",
        "About 10 AI quote drafts per month",
        "20 Requo email sends per month",
        "2 live services",
        "Inquiry, quote, and invoice CSV, PDF, and PNG exports",
        `One-time ${trialDays}-day Pro trial; no card required`,
      ],
    },
    pro: {
      id: "pro",
      label: "Pro",
      audience: "Solo owners who want more time back",
      description:
        "Save time with automatic follow-ups, more AI drafting, custom emails, and advanced insights.",
      highlights: [
        "Automatic follow-ups",
        "Custom email templates and Requo branding removal",
        "About 50 AI quote drafts per month",
        "200 Requo email sends per month",
        "10 live services",
        "AI customer agent and workflow recipes",
        "Advanced analytics and scheduled reports",
      ],
    },
    business: {
      id: "business",
      label: "Business",
      audience: "Small teams",
      description:
        "Give a small team shared access, roles, and higher limits.",
      highlights: [
        "Everything in Pro",
        "Up to 5 members with roles",
        "Audit log access and team analytics",
        "About 165 AI quote drafts per month",
        "500 Requo email sends per month",
        "Unlimited live services",
        "Up to 500 AI customer agent sessions per month",
      ],
    },
  };
}

/** Module-load fallback; runtime callers use the getters. */
export const proTrialSummary = getProTrialSummary();
export const planCatalog = getPlanCatalog();

/** "Two months free" annual-billing promo copy. */
export const annualBillingPromoCopy = "Two months free";
/**
 * Customer-facing AI drafting allowance labels. Values correspond to
 * `aiWeightedCreditsPerMonth` divided by the `quote_draft` weight (3).
 */
export const aiDraftAllowanceLabels: Record<PlanTier, string> = {
  free: "About 10 AI quote drafts per month",
  pro: "About 50 AI quote drafts per month",
  business: "About 165 AI quote drafts per month",
};

/** Short clarification shown near the pricing comparison table. */
export const aiDraftingClarification =
  "AI drafting includes new drafts and revisions, so actual usage varies by the action performed.";

/** Extractable pricing FAQs shared by the pricing page UI and its FAQ schema. */
const basePricingFaqs = [
  {
    question: "What does a Requo subscription cost?",
    answer:
      "Free is $0. In USD, Pro is $9 per month or $90 per year, and Business is $24 per month or $240 per year. Visitors in supported countries see fixed local prices instead of USD, and annual billing includes two months free. Paid subscriptions are billed per business.",
  },
  {
    question: "Is there a free trial?",
    answer:
      "Yes. New business owners get a one-time 14-day Pro trial with no card required. Existing Free businesses can start it from Billing. You get Pro features during the trial. When it ends, the business returns to the Free plan and your inquiries, quotes, invoices, and payment records stay intact.",
  },
  {
    question: "Which currency am I billed in?",
    answer:
      "Subscriptions are billed in the fixed local currency shown at checkout for your billing country. Requo supports USD, PHP, GBP, CAD, AUD, EUR, NZD, SGD, AED, INR, and ZAR. These are fixed local prices, not runtime conversions, and countries without a local price use USD.",
  },
  {
    question: "Where is local pricing available?",
    answer:
      "Local pricing is shown for the United Kingdom, Canada, Australia, the eurozone, New Zealand, Singapore, the United Arab Emirates, the Philippines, India, and South Africa. Other countries use USD. Polar selects the currency from your location and shows the final amount before payment.",
  },
  {
    question: "Are taxes included in the price?",
    answer:
      "Taxes are calculated by Polar at checkout based on your billing country. Some countries show tax-inclusive prices, while others add tax to the listed price. The checkout total is the final amount charged.",
  },
  {
    question: "Can I start free and upgrade later?",
    answer:
      "Yes. Start free with the complete inquiry-to-payment workflow, then upgrade a business when you need automatic follow-ups, more live services, more AI drafting, advanced analytics, or team access.",
  },
  {
    question: "What is included in the free plan?",
    answer:
      "The complete inquiry-to-payment workflow: unlimited inquiries, quotes, invoices, and manual payment records, manual follow-up reminders, customer-facing quote acceptance, CSV, PDF, and PNG exports, two live services, 20 Requo email sends per month, and about 10 AI quote drafts per month.",
  },
  {
    question: "What happens when the trial ends?",
    answer:
      "The business moves to the Free plan automatically. Pro-only features lock, but your data stays available. You can choose a paid plan at any time to restore them. If you subscribe during the trial, the trial ends and billing starts immediately.",
  },
  {
    question: "What happens after a customer accepts a quote?",
    answer:
      "The accepted quote converts into an invoice without retyping. You send it by email and record each manual payment until the invoice shows paid. Requo tracks payment status; it does not process cards.",
  },
] as const;

export function getPricingFaqs() {
  return basePricingFaqs.map((item) =>
    item.question === "Is there a free trial?"
      ? {
          ...item,
          answer: item.answer.replace(
            "14-day",
            `${getProTrialDays()}-day`,
          ),
        }
      : item,
  );
}

/** Module-load fallback; runtime callers use the getter. */
export const pricingFaqs = getPricingFaqs();

/* ── Pricing comparison ───────────────────────────────────────────────────── */

export type PricingComparisonCell = string | boolean | number;

export type PricingComparisonRow = {
  label: string;
  free: PricingComparisonCell;
  pro: PricingComparisonCell;
  business: PricingComparisonCell;
};

export type PricingComparisonCategory = {
  category: string;
  features: readonly PricingComparisonRow[];
};

function limitCell(
  plan: PlanTier,
  key: UsageLimitKey,
): PricingComparisonCell {
  const value = getUsageLimit(plan, key);
  if (value === null) return "Unlimited";
  return value;
}

function attachmentCell(plan: PlanTier): PricingComparisonCell {
  return formatUsageLimitValue(
    "publicInquiryAttachmentMaxBytes",
    getUsageLimit(plan, "publicInquiryAttachmentMaxBytes"),
  );
}

function aiDraftCell(plan: PlanTier): PricingComparisonCell {
  return aiDraftAllowanceLabels[plan];
}

/**
 * Single source of truth for the marketing pricing comparison table.
 * Four sections: Core workflow, Time savings, Presentation and insights, Team.
 */
export const pricingComparison: PricingComparisonCategory[] = [
  {
    category: "Core workflow",
    features: [
      { label: "Inquiries, quotes, and invoices", free: "Unlimited", pro: "Unlimited", business: "Unlimited" },
      { label: "Public inquiry submissions", free: "Unlimited", pro: "Unlimited", business: "Unlimited" },
      { label: "Public quote pages and customer acceptance", free: true, pro: true, business: true },
      { label: "Manual payment records", free: true, pro: true, business: true },
      { label: "Manual link sharing", free: "Unlimited", pro: "Unlimited", business: "Unlimited" },
      { label: "Customer history", free: true, pro: true, business: true },
      { label: "Manual follow-ups", free: true, pro: true, business: true },
      { label: "Inquiry, quote, and invoice exports (CSV, PDF, PNG)", free: true, pro: true, business: true },
      {
        label: "Live services",
        free: limitCell("free", "liveServicesPerBusiness"),
        pro: limitCell("pro", "liveServicesPerBusiness"),
        business: limitCell("business", "liveServicesPerBusiness"),
      },
      {
        label: "Custom fields per service",
        free: limitCell("free", "customFieldsPerService"),
        pro: limitCell("pro", "customFieldsPerService"),
        business: limitCell("business", "customFieldsPerService"),
      },
      {
        label: "File upload size",
        free: attachmentCell("free"),
        pro: attachmentCell("pro"),
        business: attachmentCell("business"),
      },
    ],
  },
  {
    category: "Time savings",
    features: [
      { label: "AI quote drafting", free: aiDraftCell("free"), pro: aiDraftCell("pro"), business: aiDraftCell("business") },
      {
        label: "AI assistant messages per day",
        free: limitCell("free", "assistantMessagesPerDay"),
        pro: limitCell("pro", "assistantMessagesPerDay"),
        business: limitCell("business", "assistantMessagesPerDay"),
      },
      {
        label: "Requo email sends per month",
        free: limitCell("free", "requoDocumentEmailsPerMonth"),
        pro: limitCell("pro", "requoDocumentEmailsPerMonth"),
        business: limitCell("business", "requoDocumentEmailsPerMonth"),
      },
      { label: "Automatic follow-ups", free: false, pro: true, business: true },
      {
        label: "Automatic follow-up emails per month",
        free: limitCell("free", "autoFollowUpEmailsPerMonth"),
        pro: limitCell("pro", "autoFollowUpEmailsPerMonth"),
        business: limitCell("business", "autoFollowUpEmailsPerMonth"),
      },
      { label: "AI customer agent", free: false, pro: true, business: true },
      {
        label: "AI customer agent sessions per month",
        free: limitCell("free", "agentSessionsPerMonth"),
        pro: limitCell("pro", "agentSessionsPerMonth"),
        business: limitCell("business", "agentSessionsPerMonth"),
      },
      { label: "Custom workflow recipes", free: false, pro: true, business: true },
      {
        label: "Quote library entries",
        free: limitCell("free", "quoteLibraryEntriesPerBusiness"),
        pro: limitCell("pro", "quoteLibraryEntriesPerBusiness"),
        business: limitCell("business", "quoteLibraryEntriesPerBusiness"),
      },
      {
        label: "Knowledge sources",
        free: limitCell("free", "knowledgeSourcesPerBusiness"),
        pro: limitCell("pro", "knowledgeSourcesPerBusiness"),
        business: limitCell("business", "knowledgeSourcesPerBusiness"),
      },
    ],
  },
  {
    category: "Presentation and insights",
    features: [
      { label: "Remove Requo branding", free: false, pro: true, business: true },
      { label: "Custom quote email templates", free: false, pro: true, business: true },
      { label: "Service page customization", free: false, pro: true, business: true },
      { label: "Analytics history", free: "30 days", pro: "24 months", business: "All-time" },
      { label: "Advanced analytics", free: false, pro: true, business: true },
      { label: "Scheduled analytics reports", free: false, pro: true, business: true },
      { label: "Daily analytics series export", free: false, pro: false, business: true },
    ],
  },
  {
    category: "Team",
    features: [
      {
        label: "Members",
        free: limitCell("free", "membersPerBusiness"),
        pro: limitCell("pro", "membersPerBusiness"),
        business: `Up to ${limitCell("business", "membersPerBusiness")}`,
      },
      { label: "Roles and permissions", free: false, pro: false, business: true },
      { label: "Team analytics", free: false, pro: false, business: true },
      { label: "Audit log access", free: false, pro: false, business: true },
    ],
  },
];
