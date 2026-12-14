/**
 * Per-slug solution landing content: hero, workflow, proof, FAQ, demo
 * tabs, and customer-view mocks for every solution page.
 */
import {
  BellRing,
  Camera,
  ClipboardList,
  FileText,
  ReceiptText,
  Sparkles,
} from "lucide-react";
import type { SolutionDetail } from "./solutions-data-types";
export const contractorsDetail: Record<string, SolutionDetail> = {
  "contractors-home-services": {
    slug: "contractors-home-services",
    shortTitle: "Contractors",
    headline: "Requo for contractors & home services",
    description:
      "Keep customer requests, project details, attachments, quotes, follow-ups, invoices, and payment status connected from the first message to the final payment.",
    definition:
      "Contractor quote software turns project inquiries into priced, trackable quotes: property details, scope, budget signals, and site photos arrive on one inquiry, line-item pricing builds the estimate, view tracking and follow-up tasks chase the decision, and the accepted quote becomes the invoice.",
    secondaryCtaLabel: "See the contractor workflow",
    heroCard: {
      cardTitle: "Sarah Jenkins",
      cardSubtitle: "Kitchen Renovation",
      fields: [
        { label: "Property", value: "Single-family home" },
        { label: "Scope", value: "Full kitchen renovation" },
        { label: "Attachments", value: "3 photos" },
      ],
      quoteLabel: "Quote",
      quoteValue: "$21,400",
      statusLabel: "Quote activity",
      statusValue: "Viewed",
      note: "Follow up tomorrow",
      quoteStatus: "sent",
    },
    workflow: [
      "Project inquiry",
      "Property details",
      "Estimate",
      "Quote",
      "Follow-up",
      "Approval",
      "Invoice",
      "Payment",
    ],
    demoHeadline: "One kitchen renovation. Inquiry to paid.",
    demoIntro:
      "One kitchen renovation, from inquiry to paid — nothing retyped.",
    demoTabs: [
      {
        id: "inquiry",
        label: "Project inquiry",
        stageHeadline: "The request arrives complete.",
        stageBody:
          "Property, scope, budget, and photos land on one inquiry — no return trip for the basics.",
        cardTitle: "Sarah Jenkins",
        cardSubtitle: "Kitchen Renovation inquiry",
        fields: [
          { label: "Property", value: "Single-family home" },
          { label: "Scope", value: "Full kitchen renovation" },
          { label: "Attachments", value: "3 photos" },
        ],
        quoteLabel: "Budget signal",
        quoteValue: "$18–25k",
        statusLabel: "Inquiry",
        statusValue: "New · details + photos in one place",
        note: "Property, scope, budget, and photos arrive on one inquiry",
        quoteStatus: "draft",
      },
      {
        id: "quote",
        label: "Quote",
        stageHeadline: "Price it without starting over.",
        stageBody:
          "Line items sit on the same job — photos, scope, and budget already there. The homeowner opens a link.",
        cardTitle: "Sarah Jenkins",
        cardSubtitle: "Kitchen Renovation · $21,400",
        fields: [
          { label: "Scope", value: "Full kitchen renovation" },
          { label: "Property", value: "Single-family home" },
          { label: "Attachments", value: "3 photos" },
        ],
        quoteLabel: "Quote",
        quoteValue: "$21,400",
        statusLabel: "Quote activity",
        statusValue: "Viewed",
        note: "Secure link · valid 30 days · version 2",
        quoteStatus: "sent",
      },
      {
        id: "follow-up",
        label: "Follow-up",
        stageHeadline: "Know when to nudge.",
        stageBody:
          "Each view updates the timestamp, and a due task keeps the quote visible until Sarah decides.",
        cardTitle: "Sarah Jenkins",
        cardSubtitle: "Kitchen Renovation · $21,400",
        fields: [
          { label: "Quote", value: "$21,400 · viewed" },
          { label: "Last activity", value: "Viewed 3 days ago" },
          { label: "Reminder", value: "Due today" },
        ],
        quoteLabel: "Quote",
        quoteValue: "$21,400",
        statusLabel: "Next step",
        statusValue: "Follow up tomorrow",
        note: "Owner task + copy-paste follow-up draft — no auto-send",
        quoteStatus: "sent",
      },
      {
        id: "paid",
        label: "Paid",
        stageHeadline: "Approval becomes an invoice.",
        stageBody:
          "The same lines become the invoice. The manual payment is recorded by hand — balance $0.",
        cardTitle: "Sarah Jenkins",
        cardSubtitle: "Kitchen Renovation · paid",
        fields: [
          { label: "Quote", value: "$21,400 · approved" },
          { label: "Invoice", value: "Sent from the quote" },
          { label: "Payment", value: "Bank transfer · recorded by hand" },
        ],
        quoteLabel: "Balance due",
        quoteValue: "$0",
        statusLabel: "Payment status",
        statusValue: "Paid",
        note: "One active invoice per accepted quote · manual payments only, no pay page",
        quoteStatus: "accepted",
        invoiceStatus: "paid",
      },
    ],
    featuresHeading: "Everything you need around the quote.",
    featuresIntro:
      "Not a full toolbox of extras — the pieces a contractor actually touches between the first call and the final payment.",
    features: [
      {
        icon: ClipboardList,
        title: "Ask for the job details upfront",
        body: "Inquiry forms with custom fields collect the property, scope, budget, and timeline before you drive out — so fewer quotes start with a round of questions.",
      },
      {
        icon: Camera,
        title: "Keep project photos with the request",
        body: "Customers attach photos and files to the inquiry itself. You open them next to the scope and measurements instead of digging through messages.",
      },
      {
        icon: FileText,
        title: "Price from line items, not memory",
        body: "Build the estimate from your quote library or custom lines. Every revision is snapshotted as a version, and expiry dates keep old prices from lingering.",
      },
      {
        icon: BellRing,
        title: "See which quotes are waiting",
        body: "Each view updates the timestamp and notifies you. Follow-up tasks with due dates and reminders keep open estimates visible until the homeowner decides.",
      },
      {
        icon: Sparkles,
        title: "Start from a draft, keep control of the price",
        body: "Review an AI draft built on the inquiry — line items, quantities, and notes in place — then adjust every price yourself before it goes out.",
      },
      {
        icon: ReceiptText,
        title: "Turn an approval into an invoice",
        body: "An accepted quote converts into an invoice without retyping the job. Record each manual payment — cash, bank transfer, GCash, Maya, check — and the status follows: unpaid, partially paid, paid, or overdue.",
      },
    ],
    customerView: {
      cardTitle: "Kitchen Renovation · $21,400",
      cardSubtitle: "Sent by your contractor",
      fields: [
        { label: "Scope", value: "Full kitchen renovation" },
        { label: "Valid until", value: "30 days" },
      ],
      quoteLabel: "Total",
      quoteValue: "$21,400",
      statusLabel: "Quote activity",
      statusValue: "Viewed",
      note: "The homeowner opens a secure link — no account, no app. Accept, decline, or request changes with per-item comments.",
      quoteStatus: "sent",
    },
    faqs: [
      {
        question: "Can I collect project details and photos through an inquiry?",
        answer:
          "Yes. The contractor starter form asks for the project details, budget range, target completion, and photos or plans, and adds custom fields for service location, location type, preferred visit or start date, and access notes. Free supports 3 custom fields per service, so the fourth starter field is a Pro or Business addition. Customers can attach photos and files to the inquiry itself.",
      },
      {
        question: "Can I create quotes from project requests?",
        answer:
          "Yes. Build the quote from line items using your quote library or custom lines. AI can draft a starting point from the inquiry that you review and adjust before it goes out. When you revise a quote, the previous version is archived and the next version goes out with its own version number. You can also set an expiry date.",
      },
      {
        question: "Can I keep customer and project information together?",
        answer:
          "Yes. The inquiry holds the project details, attached photos and files, and your notes in one place. Past inquiries and quotes from the same customer are grouped into a history view by email or contact handle, so repeat work starts with context.",
      },
      {
        question: "Can I track quotes that need follow-up?",
        answer:
          "Yes. Each time a customer views a quote the timestamp updates and you are notified. Follow-up tasks with due dates and reminders keep open estimates visible, and Pro and Business plans can send automatic follow-up emails for quotes that go quiet.",
      },
      {
        question: "How do payments work for a finished job?",
        answer:
          "An accepted quote converts into an invoice without retyping. You send it from Requo and record each payment by hand — cash, bank transfer, GCash, Maya, check, or other. The invoice then shows as unpaid, partially paid, paid, or overdue. Requo tracks payment status; it does not process cards or online payments.",
      },
    ],
    ctaHeadline: "Ready for the next project inquiry?",
    ctaSub:
      "Capture the request, send a clear quote, and know what needs your attention.",
    seoTitle: "Contractor Quote & Inquiry Software",
    seoDescription:
      "Turn scattered project inquiries into confident quotes: property details, photos, line-item pricing, follow-ups, invoices, and payment status in one workflow.",
    landing: {
      heroEyebrow: "From site visit to final payment",
      heroImage: {
        src: "/marketing/solutions/contractors-home-services/hero-d95bc066.jpg",
        alt: "A contractor in a hard hat pulling cable through a block wall during a renovation.",
        width: 3200,
        height: 2133,
        objectPosition: "50% 45%",
        creditUrl:
          "https://www.pexels.com/photo/man-in-black-t-shirt-holding-a-wire-8961695/",
      },
      heroCardSide: "left",
      subhead:
        "Take the job details and site photos on one inquiry, price the work line by line, track every view, and turn the approved quote into an invoice.",
      linkCardsHeading: "Everything around the quote.",
      linkCardsIntro:
        "The pieces a contractor actually touches, from the first call to the final payment.",
      linkCards: [
        {
          icon: ClipboardList,
          title: "Inquiries",
          body: "Custom forms collect the property, scope, budget, and timeline. Photos and files stay attached to the request.",
          href: "/features/inquiries",
          linkLabel: "Learn more",
        },
        {
          icon: FileText,
          title: "Quotes",
          body: "Build from your quote library or an AI draft, adjust every price, and keep a version of every revision.",
          href: "/features/quotes",
          linkLabel: "Learn more",
        },
        {
          icon: ReceiptText,
          title: "Invoices",
          body: "Invoice the approved job, record cash, transfer, check, or e-wallet payments, and keep the balance visible on every job.",
          href: "/features/invoices",
          linkLabel: "Learn more",
        },
      ],
      workflowHeading: "One record from first call to final payment.",
      workflowIntro:
        "The same job carries through every step — nothing retyped. Sarah Jenkins' $21,400 kitchen renovation is the record in every visual below.",
      workflowSteps: [
        {
          id: "inquiry",
          title: "Get the details before you drive out",
          body: "Inquiry forms collect the property, scope, budget, and timeline. Customers attach photos and files to the same request, so measurements and images arrive with it. Pro and Business include all four starter custom fields; Free keeps the first three.",
          points: [
            "Structured project details",
            "Site, budget, and timing",
            "Photos or plans attached",
          ],
          href: "/features/inquiries",
          linkLabel: "Explore inquiries",
          mock: "inquiry",
        },
        {
          id: "quote",
          title: "Price from line items, not memory",
          body: "Build estimates from your quote library or custom lines, or start from an AI draft and adjust every price yourself. Each revision is saved as a version, and expiry dates keep old prices from lingering. Free includes about 10 AI drafts a month.",
          inlineLink: { text: "AI draft", href: "/features/ai" },
          points: [
            "Five line items total $21,400",
            "Quote library or custom lines",
            "Expiry date you control",
          ],
          href: "/features/quotes",
          linkLabel: "Explore quotes",
          mock: "quote",
        },
        {
          id: "send",
          title: "Customers respond from a link",
          body: "Email the quote or paste its secure link into WhatsApp, SMS, or Messenger. Customers open it on their phone, with no account and no app, and accept, decline, or request changes.",
          points: [
            "No account or app",
            "Per-item change requests",
            "Viewed timestamp",
          ],
          href: "/features/quotes",
          linkLabel: "Explore the customer link",
          mock: "send",
        },
        {
          id: "follow-up",
          title: "Know which quotes are waiting",
          body: "Each view updates the timestamp and notifies you. Follow-up tasks with due dates and reminders keep open quotes visible until the homeowner decides.",
          points: [
            "View timestamp and alert",
            "Tasks with due dates",
            "Automatic nudges on Pro and Business",
          ],
          href: "/features/follow-ups",
          linkLabel: "Explore follow-ups",
          mock: "follow-up",
        },
        {
          id: "payment",
          title: "Turn the approval into an invoice",
          body: "An accepted quote becomes an invoice without retyping the job. Record manual payments — cash, bank transfer, GCash, Maya, check — and the status follows: unpaid, partially paid, paid, or overdue.",
          points: [
            "One active invoice per accepted quote",
            "Manual payments only, no card processing",
            "Unpaid, partially paid, paid, overdue",
          ],
          href: "/features/invoices",
          linkLabel: "Explore invoices",
          mock: "payment",
        },
      ],
      proofHeading: "Built for the jobsite, not the inbox.",
      proofIntro:
        "The details that decide a contractor's quote — scope, photos, and the customer's decision — stay on the same record.",
      proofFacts: [
        {
          value: "3 fields",
          label: "On Free, per service",
          description:
            "The contractor starter form includes service location, location type, and preferred visit. Pro and Business add more.",
        },
        {
          value: "No account",
          label: "For the homeowner to review",
          description:
            "They open a secure link, then accept, decline, or request changes line by line — no app to install.",
        },
        {
          value: "Every version",
          label: "Of the estimate stays on record",
          description:
            "Revising archives the previous version, so the approved scope is the scope you invoice.",
        },
      ],
      sample: {
        customer: "Sarah Jenkins",
        initials: "SJ",
        project: "Kitchen Renovation",
        quoteNumber: "Q-1048",
        invoiceNumber: "INV-1048",
        total: "$21,400",
        lineItems: [
          {
            label: "Shaker cabinets + hardware",
            value: "$8,400",
            spec: "14 boxes, soft-close",
          },
          {
            label: "Quartz countertops",
            value: "$4,200",
            spec: "42 sq ft, eased edge",
          },
          {
            label: "Labor and installation",
            value: "$6,300",
            spec: "2-person crew, 6 days",
          },
          {
            label: "Plumbing and electrical",
            value: "$1,800",
            spec: "Sink, disposal, 4 circuits",
          },
          {
            label: "Debris removal",
            value: "$700",
            spec: "One 20-yard dumpster",
          },
        ],
        inquiryFields: [
          { label: "Property", value: "Single-family home" },
          { label: "Preferred start", value: "Apr 8" },
          { label: "Budget range", value: "$18–25k" },
          { label: "Target completion", value: "6 weeks" },
        ],
        attachmentLabel: "Site photos",
        attachmentCount: "3 photos",
        attachmentTiles: ["Kitchen demo", "Floor layout", "Cabinets"],
        attachmentImages: [
          {
            src: "/marketing/solutions/contractors/kitchen-demo.jpg",
            width: 320,
            height: 240,
          },
          {
            src: "/marketing/solutions/contractors/step-stool.jpg",
            width: 320,
            height: 240,
          },
          {
            src: "/marketing/solutions/contractors/cabinet-hardware.jpg",
            width: 320,
            height: 240,
          },
        ],
        attachmentSummary: "Budget range $18–25k · 3 photos",
        quoteFooter: "Secure link · expiry date you control",
        followUpTitle: "Follow up on kitchen quote",
        followUpMessage:
          "Hi Sarah — just checking in on the kitchen quote. Happy to walk through any of the line items.",
        paymentMethod: "Bank transfer",
      },
      // No testimonial is rendered until a real, attributable quote exists.
    },
  },
};
