/**
 * Solution landing-page data types shared by the links, details, and
 * marketing solution components.
 */
import type { LucideIcon } from "lucide-react";

import type { InvoiceStatus } from "@/features/invoices/types";
import type { QuoteStatus } from "@/features/quotes/types";
export type SolutionLink = {
  slug: string;
  title: string;
  description: string;
  icon: LucideIcon;
};

export type SolutionExampleField = {
  label: string;
  value: string;
};

export type SolutionLandingLineItem = SolutionExampleField & {
  /** Optional quantity or specification shown under a quote line item. */
  spec?: string;
};

export type SolutionLandingAttachmentImage = {
  src: string;
  width: number;
  height: number;
};

/** Shared shape for every product card: hero, demo tabs, customer view. */
export type SolutionCardData = {
  cardTitle: string;
  cardSubtitle: string;
  fields: readonly SolutionExampleField[];
  quoteLabel: string;
  quoteValue: string;
  statusLabel: string;
  statusValue: string;
  note: string;
  quoteStatus: QuoteStatus;
  /**
   * Set only for invoice moments (accepted quote → invoice → manual
   * payments). Takes precedence over `quoteStatus` in the card shell so the
   * paid tail renders a real invoice badge instead of a quote badge.
   */
  invoiceStatus?: InvoiceStatus;
};

export type SolutionDemoTab = {
  id: string;
  label: string;
  /** Left-column title for the journey narrative (benefit, not feature). */
  stageHeadline: string;
  /** 1–2 sentences supporting the stage headline. */
  stageBody: string;
  /**
   * Chips proving "nothing retyped". Defaults to the first tab's field
   * values when omitted.
   */
  carriedForward?: readonly string[];
} & SolutionCardData;

export type SolutionFeature = {
  icon: LucideIcon;
  title: string;
  body: string;
};

export type SolutionFaq = {
  question: string;
  answer: string;
};

export type SolutionCustomerView = SolutionCardData;

export type SolutionLandingLinkCard = {
  icon: LucideIcon;
  title: string;
  body: string;
  href: string;
  linkLabel: string;
};

export type SolutionLandingWorkflowMock =
  | "inquiry"
  | "quote"
  | "send"
  | "follow-up"
  | "payment";

export type SolutionLandingInlineLink = {
  text: string;
  href: string;
};

export type SolutionLandingWorkflowStep = {
  id: string;
  title: string;
  body: string;
  /** Optional inline link inside `body`, e.g. "AI draft" → /features/ai. */
  inlineLink?: SolutionLandingInlineLink;
  points: readonly string[];
  /** Primary text link under the step, pointing at the matching feature page. */
  href: string;
  linkLabel: string;
  mock: SolutionLandingWorkflowMock;
};

export type SolutionLandingProofFact = {
  value: string;
  label: string;
  description: string;
};

export type SolutionTestimonial = {
  quote: string;
  name: string;
  role: string;
};

/**
 * One illustrative record shared by the hero and every workflow mock on a
 * landing page. Values are sample data, never a customer claim.
 */
export type SolutionLandingSample = {
  customer: string;
  initials: string;
  project: string;
  quoteNumber: string;
  invoiceNumber: string;
  total: string;
  lineItems: readonly SolutionLandingLineItem[];
  inquiryFields: readonly SolutionExampleField[];
  attachmentLabel: string;
  attachmentCount: string;
  attachmentTiles: readonly string[];
  /** Real sample photos for the inquiry mock, when the solution has them. */
  attachmentImages?: readonly SolutionLandingAttachmentImage[];
  attachmentSummary: string;
  quoteFooter: string;
  followUpTitle: string;
  followUpMessage: string;
  paymentMethod: string;
};

export type SolutionLandingHeroImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** CSS object-position for the fixed-height hero crop. */
  objectPosition: string;
  /** Source page for the stock photo, kept for traceability. */
  creditUrl: string;
};

/**
 * Optional landing treatment layered over the shared solution page. Only a
 * solution with this content renders the longer page; the other solution
 * pages keep the concise shared template.
 */
export type SolutionLandingContent = {
  heroEyebrow: string;
  heroImage: SolutionLandingHeroImage;
  heroCardSide: "left" | "right";
  subhead: string;
  linkCardsHeading: string;
  linkCardsIntro: string;
  linkCards: readonly SolutionLandingLinkCard[];
  workflowHeading: string;
  workflowIntro: string;
  workflowSteps: readonly SolutionLandingWorkflowStep[];
  proofHeading: string;
  proofIntro: string;
  proofFacts: readonly SolutionLandingProofFact[];
  sample: SolutionLandingSample;
  /**
   * Data-driven on purpose. The testimonial section renders nothing until a
   * real, attributable quote exists.
   */
  testimonial?: SolutionTestimonial;
};

export type SolutionDetail = {
  slug: string;
  /** Short label for headings and footer links. */
  shortTitle: string;
  headline: string;
  description: string;
  /** 40–60 word extractable definition answering "what is it". */
  definition: string;
  secondaryCtaLabel: string;
  heroCard: SolutionCardData;
  /** Business-specific workflow. Last four steps are always the supported tail. */
  workflow: readonly string[];
  demoHeadline: string;
  demoIntro: string;
  demoTabs: readonly SolutionDemoTab[];
  featuresHeading: string;
  featuresIntro: string;
  features: readonly SolutionFeature[];
  customerView: SolutionCustomerView;
  faqs: readonly SolutionFaq[];
  ctaHeadline: string;
  ctaSub: string;
  seoTitle: string;
  seoDescription: string;
  /** Present only for solutions with the longer landing-page treatment. */
  landing?: SolutionLandingContent;
};

