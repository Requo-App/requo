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
  Users,
} from "lucide-react";
import type { SolutionDetail } from "./solutions-data-types";
export const creativeDetail: Record<string, SolutionDetail> = {
  "creative-marketing": {
    slug: "creative-marketing",
    shortTitle: "Creative",
    headline: "Requo for creative & marketing studios",
    description:
      "Keep briefs, deliverables, scope, attachments, quotes, approvals, follow-ups, and billing connected from the first client message.",
    definition:
      "Quote software for creative businesses runs the brief-to-approval loop on one record: objectives, timeline, and reference assets arrive as a structured brief, each deliverable is priced on its own line, revision requests carry per-item comments, and the approved version becomes the invoice.",
    secondaryCtaLabel: "See the creative workflow",
    heroCard: {
      cardTitle: "Northstar Studio",
      cardSubtitle: "Brand Identity · $4,800",
      fields: [
        { label: "Deliverables", value: "Logo · Identity · Guidelines" },
        { label: "Timeline", value: "6 weeks" },
        { label: "Attachments", value: "4 files" },
      ],
      quoteLabel: "Quote",
      quoteValue: "$4,800",
      statusLabel: "Status",
      statusValue: "Awaiting approval",
      note: "Secure link — the client responds in one tap",
      quoteStatus: "sent",
    },
    workflow: [
      "Creative inquiry",
      "Brief",
      "Scope",
      "Quote",
      "Follow-up",
      "Approval",
      "Invoice",
      "Payment",
    ],
    demoHeadline: "One brand project. Brief to paid.",
    demoIntro:
      "One brand identity project, from brief to paid — nothing retyped.",
    demoTabs: [
      {
        id: "brief",
        label: "Brief",
        stageHeadline: "The brief arrives complete.",
        stageBody:
          "Objectives, timeline, and references land on one inquiry — the context behind the price stays attached.",
        cardTitle: "Northstar Studio",
        cardSubtitle: "Brand identity inquiry",
        fields: [
          { label: "Needs", value: "Logo · Identity · Guidelines" },
          { label: "Timeline", value: "6 weeks" },
          { label: "References", value: "4 files attached" },
        ],
        quoteLabel: "Budget signal",
        quoteValue: "$4,800",
        statusLabel: "Brief",
        statusValue: "Objectives + references in one place",
        note: "Brief, assets, and notes stay on the inquiry",
        quoteStatus: "draft",
      },
      {
        id: "quote",
        label: "Quote",
        stageHeadline: "Price it without starting over.",
        stageBody:
          "Deliverables sit on the same project — brief and assets already there. The client opens a link.",
        cardTitle: "Northstar Studio",
        cardSubtitle: "Brand Identity · $4,800",
        fields: [
          { label: "Deliverables", value: "Logo · Identity · Guidelines" },
          { label: "Timeline", value: "6 weeks · 2 revisions" },
          { label: "Terms", value: "Valid 30 days" },
        ],
        quoteLabel: "Quote",
        quoteValue: "$4,800",
        statusLabel: "Status",
        statusValue: "Viewed · reminder set",
        note: "Secure link · per-item comments on revision requests",
        quoteStatus: "sent",
      },
      {
        id: "approval",
        label: "Approval",
        stageHeadline: "Approval locks the version.",
        stageBody:
          "Per-item comments resolve into a new version — then the client approves the exact scope, ready to invoice.",
        cardTitle: "Northstar Studio",
        cardSubtitle: "Brand Identity · $4,800",
        fields: [
          { label: "Feedback", value: "Per-item comments" },
          { label: "Revision", value: "New version sent" },
          { label: "Decision", value: "Approved" },
        ],
        quoteLabel: "Quote",
        quoteValue: "$4,800",
        statusLabel: "Status",
        statusValue: "Approved",
        note: "Approval snapshots the exact version — then invoices",
        quoteStatus: "accepted",
      },
      {
        id: "paid",
        label: "Paid",
        stageHeadline: "Approval becomes an invoice.",
        stageBody:
          "The same deliverables become the invoice. The manual payment is recorded by hand — balance $0.",
        cardTitle: "Northstar Studio",
        cardSubtitle: "Brand Identity · paid",
        fields: [
          { label: "Quote", value: "$4,800 · approved" },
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
    featuresHeading: "Everything around the brief.",
    featuresIntro:
      "The pieces that keep a creative project quotable — without pretending to be project-management software.",
    features: [
      {
        icon: ClipboardList,
        title: "Let clients submit a real brief",
        body: "Inquiry forms with custom fields ask for objectives, deliverables, timeline, and budget — so fewer projects start with a three-message brief and a prayer.",
      },
      {
        icon: Camera,
        title: "Keep assets with the opportunity",
        body: "Reference files, logos, and brand assets attach to the inquiry itself. When you quote, the context that justifies the price is right there.",
      },
      {
        icon: FileText,
        title: "Quote deliverables, not hours of mystery",
        body: "Each deliverable gets its own line. When the client asks for changes, revision requests arrive with per-item comments and the quote goes out as a clean new version.",
      },
      {
        icon: BellRing,
        title: "Chase approvals without the awkward",
        body: "View tracking tells you the proposal landed. Follow-up tasks and reminders — plus automatic nudges on Pro and Business — keep the decision moving.",
      },
      {
        icon: Users,
        title: "Remember every client",
        body: "Past briefs and quotes from the same client group into a history view by email — so the next project starts with context instead of a blank page.",
      },
      {
        icon: ReceiptText,
        title: "Bill the approved scope",
        body: "An accepted quote becomes an invoice without retyping deliverables. Record manual payments as they arrive; the status follows from unpaid to paid.",
      },
    ],
    customerView: {
      cardTitle: "Brand Identity · $4,800",
      cardSubtitle: "Sent by your studio",
      fields: [
        { label: "Deliverables", value: "Logo · Identity · Guidelines" },
        { label: "Timeline", value: "6 weeks" },
      ],
      quoteLabel: "Total",
      quoteValue: "$4,800",
      statusLabel: "Status",
      statusValue: "Awaiting approval",
      note: "The client opens a secure link on their phone. They accept, decline, or request changes — with comments on the exact deliverable.",
      quoteStatus: "sent",
    },
    faqs: [
      {
        question: "Can clients submit creative briefs?",
        answer:
          "Yes. Public inquiry forms can collect the project brief, target date, where the work will be used, budget, and reference files — so the brief arrives before the first call instead of as scattered messages.",
      },
      {
        question: "Can I attach project files to an inquiry?",
        answer:
          "Yes. Customers can attach reference files, logos, and brand assets to the inquiry itself, and they stay with the opportunity through quoting, revisions, and approval.",
      },
      {
        question: "Can I keep deliverables with the quote?",
        answer:
          "Yes. Each deliverable is quoted on its own line item, and every revision is saved as a version — so the client always sees exactly what the price covers.",
      },
      {
        question: "Can I track approval and follow-up?",
        answer:
          "Yes. View tracking shows when the proposal lands, change requests arrive with per-item comments, and follow-up tasks with reminders — plus automatic nudges on Pro and Business — keep the decision from stalling.",
      },
      {
        question: "How does billing work after approval?",
        answer:
          "An accepted quote converts into an invoice without retyping the deliverables. You record each manual payment — cash, bank transfer, GCash, Maya, check, or other — and the invoice shows as unpaid, partially paid, paid, or overdue. Requo tracks payment status; it does not process cards or online payments.",
      },
    ],
    ctaHeadline: "Give every project brief a clearer path to approval.",
    ctaSub:
      "Keep the brief, the assets, and the quote in one place.",
    seoTitle: "Quote Software for Creative & Marketing Studios",
    seoDescription:
      "From brief to approval: collect the project brief and reference files, quote each deliverable, handle revisions with comments, and invoice the approved scope.",
    landing: {
      heroEyebrow: "From brief to approved deliverables",
      heroImage: {
        src: "/marketing/solutions/creative-marketing/hero-7825cb9e.jpg",
        alt: "A graphic designer reviewing image layouts on a desktop screen in a studio.",
        width: 3200,
        height: 2133,
        objectPosition: "55% 50%",
        creditUrl: "https://www.pexels.com/photo/man-working-on-computer-13451105/",
      },
      heroCardSide: "left",
      subhead:
        "Take the brief and references on one inquiry, price each deliverable, keep every revision, and invoice the approved scope.",
      linkCardsHeading: "Everything around the brief.",
      linkCardsIntro:
        "The pieces a studio actually touches, from the first client message to the final payment.",
      linkCards: [
        {
          icon: ClipboardList,
          title: "Inquiries",
          body: "Custom forms collect the project brief, target date, where the work will be used, budget, and reference files, so the brief arrives before the first call.",
          href: "/features/inquiries",
          linkLabel: "Learn more",
        },
        {
          icon: FileText,
          title: "Quotes",
          body: "Price each deliverable on its own line, send a secure link, and keep every revision on the record.",
          href: "/features/quotes",
          linkLabel: "Learn more",
        },
        {
          icon: ReceiptText,
          title: "Invoices",
          body: "Invoice the approved scope, record the deposit and final payment, and keep the balance visible.",
          href: "/features/invoices",
          linkLabel: "Learn more",
        },
      ],
      workflowHeading: "From brief to approved, paid work.",
      workflowIntro:
        "Northstar Studio's $4,800 brand identity project stays on one record from brief to final payment. Every stage below uses the same project — nothing is retyped.",
      workflowSteps: [
        {
          id: "inquiry",
          title: "The brief arrives complete",
          body: "The inquiry captures the goal, target date, where the work will be used, budget, and reference files. The context behind the price stays attached.",
          points: [
            "Goal and audience",
            "Timing and placement",
            "Reference files attached",
          ],
          href: "/features/inquiries",
          linkLabel: "Explore inquiries",
          mock: "inquiry",
        },
        {
          id: "quote",
          title: "Price deliverables, not hours of mystery",
          body: "Build the $4,800 quote from four lines: strategy, logo, identity system, and guidelines. Start from an AI draft or your quote library and adjust every price. Free includes about 10 AI drafts a month.",
          inlineLink: { text: "AI draft", href: "/features/ai" },
          points: [
            "Four deliverables, one total",
            "Quote library or custom lines",
            "Expiry date you control",
          ],
          href: "/features/quotes",
          linkLabel: "Explore quotes",
          mock: "quote",
        },
        {
          id: "send",
          title: "The client responds from a link",
          body: "Email the quote or paste its secure link into chat. The client opens it on their phone, with no account, and can accept, decline, or request changes on individual deliverables.",
          points: [
            "No account or app",
            "Comments on individual lines",
            "Viewed timestamp",
          ],
          href: "/features/quotes",
          linkLabel: "Explore the client link",
          mock: "send",
        },
        {
          id: "follow-up",
          title: "Keep the decision moving",
          body: "Each view updates the timestamp and notifies you. Follow-up tasks with due dates keep the quote visible; Pro and Business can send automatic follow-up emails.",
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
          title: "Approval becomes an invoice",
          body: "The accepted quote becomes an invoice without retyping the deliverables. Record the client's bank transfer by hand and the balance drops to $0.",
          points: [
            "One active invoice per accepted quote",
            "Manual payments, including partial",
            "Unpaid, partially paid, paid, overdue",
          ],
          href: "/features/invoices",
          linkLabel: "Explore invoices",
          mock: "payment",
        },
      ],
      proofHeading: "Built for the brief.",
      proofIntro:
        "References, deliverables, and revisions stay attached to the project — not scattered across email and drive links.",
      proofFacts: [
        {
          value: "References",
          label: "Attached to the brief",
          description:
            "Moodboards, logo references, and guidelines arrive with the inquiry, not after the first call.",
        },
        {
          value: "Per deliverable",
          label: "Feedback on the exact line",
          description:
            "The client comments on a specific deliverable, and the revision goes out as a new version.",
        },
        {
          value: "No account",
          label: "For the client to approve",
          description:
            "A secure link works on any device, so approval does not wait on a login.",
        },
      ],
      sample: {
        customer: "Northstar Studio",
        initials: "NS",
        project: "Brand Identity",
        quoteNumber: "Q-2071",
        invoiceNumber: "INV-2071",
        total: "$4,800",
        lineItems: [
          { label: "Brand strategy", value: "$1,200" },
          { label: "Logo design", value: "$1,800" },
          { label: "Identity system", value: "$1,400" },
          { label: "Brand guidelines", value: "$400" },
        ],
        inquiryFields: [
          { label: "Project", value: "Brand identity" },
          { label: "Target date", value: "6 weeks" },
          { label: "Use", value: "Web · Social · Print" },
          { label: "Budget", value: "$4–6k" },
        ],
        attachmentLabel: "Reference files",
        attachmentCount: "3 attached",
        attachmentTiles: ["Moodboard", "Logo refs", "Guidelines"],
        attachmentSummary: "Budget $4–6k · 3 files",
        quoteFooter: "Secure link · revisions sent as a new version",
        followUpTitle: "Follow up on brand identity quote",
        followUpMessage:
          "Hi Northstar team — just checking in on the brand identity quote. Happy to walk through the deliverables.",
        paymentMethod: "Bank transfer",
      },
    },
  },
};
