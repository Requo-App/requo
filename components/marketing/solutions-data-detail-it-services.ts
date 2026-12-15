/**
 * Per-slug solution landing content: hero, workflow, proof, FAQ, demo
 * tabs, and customer-view mocks for every solution page.
 */
import {
  BellRing,
  ClipboardList,
  FileText,
  Link2,
  ReceiptText,
  Users,
} from "lucide-react";
import type { SolutionDetail } from "./solutions-data-types";
export const itServicesDetail: Record<string, SolutionDetail> = {
  "professional-it-services": {
    slug: "professional-it-services",
    shortTitle: "Professional & IT",
    headline: "Requo for professional & IT services",
    description:
      "Keep client requirements, scope, quotes, follow-ups, invoices, and payment status together — without rebuilding the same information across tools.",
    definition:
      "Proposal software for professional and IT services turns discovery inquiries into scoped, signable proposals: requirements and files stay on one record, deliverables and fees are priced line by line, clients respond through a secure link, and the approved scope converts into an invoice without retyping.",
    secondaryCtaLabel: "See the professional workflow",
    heroCard: {
      cardTitle: "Acme Consulting",
      cardSubtitle: "Growth Strategy · $8,500",
      fields: [
        { label: "Scope", value: "12-week engagement" },
        { label: "Deliverables", value: "Workshop · Analysis · Plan" },
        { label: "Terms", value: "Valid 30 days" },
      ],
      quoteLabel: "Proposal",
      quoteValue: "$8,500",
      statusLabel: "Client activity",
      statusValue: "Viewed 2h ago",
      note: "Secure link — no account needed to respond",
      quoteStatus: "sent",
    },
    workflow: [
      "Client inquiry",
      "Requirements",
      "Discovery",
      "Proposal / Quote",
      "Follow-up",
      "Approval",
      "Invoice",
      "Payment",
    ],
    demoHeadline: "One strategy engagement. Inquiry to paid.",
    demoIntro:
      "One strategy engagement, from inquiry to paid — nothing retyped.",
    demoTabs: [
      {
        id: "inquiry",
        label: "Client inquiry",
        stageHeadline: "The request arrives complete.",
        stageBody:
          "Needs, timeline, and files land on one inquiry — discovery starts with context, not questions.",
        cardTitle: "Acme Consulting",
        cardSubtitle: "Growth strategy inquiry",
        fields: [
          { label: "Needs", value: "Market analysis + growth plan" },
          { label: "Timeline", value: "Start next quarter" },
          { label: "Files", value: "Intro call notes attached" },
        ],
        quoteLabel: "Budget range",
        quoteValue: "$8,500",
        statusLabel: "Inquiry",
        statusValue: "New · requirements in one place",
        note: "Requirements and files stay on the inquiry",
        quoteStatus: "draft",
      },
      {
        id: "proposal",
        label: "Proposal",
        stageHeadline: "Scope it without starting over.",
        stageBody:
          "Deliverables and fees sit on the same record — requirements already there. The client opens a link.",
        cardTitle: "Acme Consulting",
        cardSubtitle: "Growth Strategy · $8,500",
        fields: [
          { label: "Scope", value: "12-week engagement" },
          { label: "Deliverables", value: "Workshop · Analysis · Plan" },
          { label: "Terms", value: "Valid 30 days" },
        ],
        quoteLabel: "Proposal",
        quoteValue: "$8,500",
        statusLabel: "Client activity",
        statusValue: "Viewed 2h ago",
        note: "Secure link · valid 30 days · version 1",
        quoteStatus: "sent",
      },
      {
        id: "follow-up",
        label: "Follow-up",
        stageHeadline: "Know when to nudge.",
        stageBody:
          "Each view updates the timestamp, and a due task keeps the proposal visible until Acme decides.",
        cardTitle: "Acme Consulting",
        cardSubtitle: "Growth Strategy · $8,500",
        fields: [
          { label: "Proposal", value: "$8,500 · viewed" },
          { label: "Last activity", value: "Viewed yesterday" },
          { label: "Reminder", value: "Due tomorrow" },
        ],
        quoteLabel: "Proposal",
        quoteValue: "$8,500",
        statusLabel: "Next step",
        statusValue: "Follow up",
        note: "Owner task + copy-paste follow-up draft — no auto-send",
        quoteStatus: "sent",
      },
      {
        id: "paid",
        label: "Paid",
        stageHeadline: "Approval becomes an invoice.",
        stageBody:
          "The same scope becomes the invoice. The manual payment is recorded by hand — balance $0.",
        cardTitle: "Acme Consulting",
        cardSubtitle: "Growth Strategy · paid",
        fields: [
          { label: "Proposal", value: "$8,500 · approved" },
          { label: "Invoice", value: "Sent from the proposal" },
          { label: "Payment", value: "Bank transfer · recorded by hand" },
        ],
        quoteLabel: "Balance due",
        quoteValue: "$0",
        statusLabel: "Payment status",
        statusValue: "Paid",
        note: "One invoice per proposal · manual payments only, no pay page",
        quoteStatus: "accepted",
        invoiceStatus: "paid",
      },
    ],
    featuresHeading: "Everything around the proposal.",
    featuresIntro:
      "The pieces that turn a vague client request into scoped, approved, billable work.",
    features: [
      {
        icon: ClipboardList,
        title: "Capture requirements once",
        body: "Inquiry forms with custom fields collect the engagement type, goals, timeline, and budget. Your discovery notes live on the same inquiry the request arrived on.",
      },
      {
        icon: FileText,
        title: "Write scope the client can sign off on",
        body: "Line items spell out deliverables, phases, and fees. When the client asks for changes, revision requests come back with per-item comments and the proposal goes out as a new version.",
      },
      {
        icon: Link2,
        title: "Send a proposal they can act on",
        body: "Every proposal goes out as a secure link. Clients review it on any device and accept, decline, or request changes — and you see the moment it's viewed.",
      },
      {
        icon: BellRing,
        title: "Follow up before the trail cools",
        body: "Open proposals stay visible with follow-up tasks, due dates, and reminders. Eligible plans add automatic nudge emails for proposals waiting on a decision.",
      },
      {
        icon: Users,
        title: "Remember every client",
        body: "Past inquiries and proposals from the same client group into a history view by email — so the next engagement starts with context, not a blank page.",
      },
      {
        icon: ReceiptText,
        title: "Bill from the approved scope",
        body: "An accepted proposal becomes an invoice without retyping the engagement. Record manual payments as they arrive and watch the status move from unpaid to paid.",
      },
    ],
    customerView: {
      cardTitle: "Growth Strategy · $8,500",
      cardSubtitle: "Sent by your consultant",
      fields: [
        { label: "Scope", value: "12-week engagement" },
        { label: "Deliverables", value: "Workshop · Analysis · Plan" },
      ],
      quoteLabel: "Total",
      quoteValue: "$8,500",
      statusLabel: "Client activity",
      statusValue: "Viewed 2h ago",
      note: "The client opens a secure link — no account needed. Accept, decline, or request changes, with comments on individual items.",
      quoteStatus: "sent",
    },
    faqs: [
      {
        question: "Can I keep client requirements with a proposal?",
        answer:
          "Yes. The inquiry holds the original request, attached files, and your discovery notes. The proposal is built from that same record, and every version stays on it — so the reasoning behind the scope is never lost.",
      },
      {
        question: "Can Requo handle custom service quotes?",
        answer:
          "Yes. There are no fixed packages to squeeze into: proposals are built from custom line items, so phased engagements, workshops, and one-off advisory work are all priced the way you actually sell them.",
      },
      {
        question: "How does the client respond to a proposal?",
        answer:
          "Through a secure link — no account needed. They can accept, decline, or request changes, including comments on individual line items. You see when the proposal is viewed and every response on the record.",
      },
      {
        question: "Can I track proposal follow-ups?",
        answer:
          "Yes. Follow-up tasks with due dates and reminders keep open proposals visible, view tracking shows when a client has seen the proposal, and Pro and Business can send automatic follow-up emails while you wait on a decision.",
      },
      {
        question: "How does approved work move into invoicing?",
        answer:
          "An accepted proposal converts into an invoice without retyping the scope. Record each manual payment — cash, bank transfer, GCash, Maya, check, or other — and the invoice shows as unpaid, partially paid, paid, or overdue. Requo tracks payment status; it does not process cards or online payments.",
      },
    ],
    ctaHeadline: "Give the next client inquiry a clear path forward.",
    ctaSub:
      "Scope it once, propose it clearly, and follow it through to paid.",
    seoTitle: "Proposal Software for Professional & IT Services",
    seoDescription:
      "Turn client inquiries into scoped proposals: capture requirements, spell out deliverables, share secure links, follow up, and invoice from the approved scope.",
    landing: {
      heroEyebrow: "From discovery call to signed scope",
      heroImage: {
        src: "/marketing/solutions/professional-it-services/hero-29f16044.jpg",
        alt: "An IT engineer checking a tablet beside server racks in a data center.",
        width: 3200,
        height: 2136,
        objectPosition: "60% 50%",
        creditUrl:
          "https://www.pexels.com/photo/software-engineer-standing-beside-server-racks-1181354/",
      },
      heroCardSide: "left",
      subhead:
        "Turn discovery notes into a scoped, phased proposal, keep the client's context attached, and carry the approved scope through to payment.",
      linkCardsHeading: "Everything around the proposal.",
      linkCardsIntro:
        "The pieces a client-facing team actually touches, from discovery call to final payment.",
      linkCards: [
        {
          icon: ClipboardList,
          title: "Inquiries",
          body: "Custom forms collect the challenge, format, participant count, desired start, budget, and reference files, so discovery starts with context.",
          href: "/features/inquiries",
          linkLabel: "Learn more",
        },
        {
          icon: FileText,
          title: "Proposals",
          body: "Build from your quote library or an AI draft, adjust every fee, and send a secure link the client can accept or comment on.",
          href: "/features/quotes",
          linkLabel: "Learn more",
        },
        {
          icon: ReceiptText,
          title: "Invoices",
          body: "Invoice the approved engagement, record the client's transfer, and track retainers or milestone payments.",
          href: "/features/invoices",
          linkLabel: "Learn more",
        },
      ],
      workflowHeading: "One engagement, discovery to payment.",
      workflowIntro:
        "Acme Consulting's $8,500 growth strategy stays on one record from discovery to the final manual payment. Every stage below uses the same engagement — nothing is retyped.",
      workflowSteps: [
        {
          id: "inquiry",
          title: "Start with the client's context",
          body: "The inquiry collects the challenge, preferred format, participant count, desired start, budget, and reference files. Discovery begins with the client's own words instead of a blank page.",
          points: [
            "Challenge and constraints",
            "Budget and timing",
            "Reference files attached",
          ],
          href: "/features/inquiries",
          linkLabel: "Explore inquiries",
          mock: "inquiry",
        },
        {
          id: "quote",
          title: "Price the scope line by line",
          body: "Turn the inquiry into an $8,500 proposal: discovery, analysis, workshop, roadmap, and presentation each on its own line. Start from an AI draft and adjust every fee yourself. Free includes about 10 AI drafts a month.",
          inlineLink: { text: "AI draft", href: "/features/ai" },
          points: [
            "Five deliverables, one total",
            "AI draft or custom lines",
            "Expiry date you control",
          ],
          href: "/features/quotes",
          linkLabel: "Explore proposals",
          mock: "quote",
        },
        {
          id: "send",
          title: "The client responds from a link",
          body: "Send the proposal by email or paste its secure link into chat. The client opens it on any device, with no account, and can accept, decline, or request changes.",
          points: [
            "No account or app",
            "Per-item change requests",
            "Viewed timestamp",
          ],
          href: "/features/quotes",
          linkLabel: "Explore the client link",
          mock: "send",
        },
        {
          id: "follow-up",
          title: "Know which proposals are waiting",
          body: "Each view updates the timestamp and notifies you. Follow-up tasks with due dates and reminders keep the decision visible; Pro and Business can send automatic follow-up emails.",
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
          body: "The accepted scope becomes an invoice without retyping the five lines. Record the client's bank transfer by hand and the balance drops to $0.",
          points: [
            "One active invoice per accepted proposal",
            "Manual payments, including partial",
            "Unpaid, partially paid, paid, overdue",
          ],
          href: "/features/invoices",
          linkLabel: "Explore invoices",
          mock: "payment",
        },
      ],
      proofHeading: "Built for scoped engagements.",
      proofIntro:
        "Discovery, proposal, and approval stay on one record, so the scope you priced is the scope you invoice.",
      proofFacts: [
        {
          value: "6 fields",
          label: "On the consultant starter form",
          description:
            "The challenge, format, participant count, start date, budget, and reference files arrive together.",
        },
        {
          value: "10 AI drafts",
          label: "A month on Free",
          description:
            "Draft the proposal from the inquiry, then adjust every fee before it goes out.",
        },
        {
          value: "Per-line comments",
          label: "On individual deliverables",
          description:
            "The client marks up the exact line, and the revision goes out as a new version.",
        },
      ],
      sample: {
        customer: "Acme Consulting",
        initials: "AC",
        project: "Growth Strategy",
        quoteNumber: "Q-3102",
        invoiceNumber: "INV-3102",
        total: "$8,500",
        lineItems: [
          { label: "Discovery & interviews", value: "$1,500" },
          { label: "Market analysis", value: "$2,200" },
          { label: "Workshop facilitation", value: "$1,800" },
          { label: "Growth plan & roadmap", value: "$2,400" },
          { label: "Final presentation", value: "$600" },
        ],
        inquiryFields: [
          { label: "Goal", value: "Market analysis + growth plan" },
          { label: "Format", value: "Online" },
          { label: "Participants", value: "6" },
          { label: "Start", value: "Next quarter" },
        ],
        attachmentLabel: "Reference files",
        attachmentCount: "3 attached",
        attachmentTiles: ["Brief", "Data", "Notes"],
        attachmentSummary: "Budget $8–10k · 3 files",
        quoteFooter: "Secure link · valid 30 days",
        followUpTitle: "Follow up on growth strategy proposal",
        followUpMessage:
          "Hi Acme team — just checking in on the proposal. Happy to walk through the scope.",
        paymentMethod: "Bank transfer",
      },
    },
  },
};
