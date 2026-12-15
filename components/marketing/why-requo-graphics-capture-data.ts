/** Capture graphic demo data: typed agent jobs, steps, and stats. */
"use client";

/** Capture card mock: typed AI triage run with counting stats. */

import { type ReactNode } from "react";
import {
  CircleCheck,
  Clock3,
  FileText,
  Inbox,
  Mail,
  Search,
  Send,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

import {
  type ParagraphPart,
} from "./why-requo-graphics-shared";

export type AgentStep = {
  icon: LucideIcon;
  runningLabel: string;
  doneLabel: ReactNode;
  result: ReactNode;
};

export type AgentJob = {
  pageTitle: string;
  heading: string;
  paragraph: ParagraphPart[];
  removed?: string;
  steps: AgentStep[];
  stats: {
    new: [number, number];
    reply: [number, number];
    ready: [number, number];
  };
  summary: string;
};

export const agentJobs: AgentJob[] = [
  {
    pageTitle: "Inquiry inbox",
    heading: "Every request in one place",
    paragraph: [
      { text: "See who asked, " },
      { text: "what they need", className: "why-ink-link" },
      { text: ", and when to reply." },
    ],
    removed: "Customers wait two days for a first reply.",
    steps: [
      {
        icon: Mail,
        runningLabel: "Reading new inquiry…",
        doneLabel: "Read Sarah Jenkins’ request",
        result: "Kitchen remodel · 12–18k budget",
      },
      {
        icon: Search,
        runningLabel: "Checking for duplicates…",
        doneLabel: "No duplicates found",
        result: "New customer",
      },
      {
        icon: FileText,
        runningLabel: "Extracting the scope…",
        doneLabel: "Scope captured",
        result: "3 line items ready to quote",
      },
      {
        icon: Sparkles,
        runningLabel: "Drafting the next step…",
        doneLabel: "Draft ready for review",
        result: "Reply in 12 minutes",
      },
    ],
    stats: { new: [2, 14], reply: [120, 18], ready: [3, 120] },
    summary: "4 steps · 3 line items · 1 draft",
  },
  {
    pageTitle: "Quote library",
    heading: "Quote from what you already know",
    paragraph: [
      { text: "AI matches your " },
      { text: "pricing library", className: "why-ink-link" },
      { text: " and past quotes, then you review." },
    ],
    removed: "Rebuilding the same scope every time.",
    steps: [
      {
        icon: Inbox,
        runningLabel: "Opening the request…",
        doneLabel: "Opened kitchen remodel inquiry",
        result: "2 files attached",
      },
      {
        icon: FileText,
        runningLabel: "Matching saved services…",
        doneLabel: "Matched 3 saved services",
        result: "Cabinet refacing · counters ·install",
      },
      {
        icon: Sparkles,
        runningLabel: "Drafting line items…",
        doneLabel: "Draft created",
        result: "You approve every price",
      },
      {
        icon: Send,
        runningLabel: "Preparing the quote…",
        doneLabel: "Quote link ready",
        result: "Sent in 9 minutes",
      },
    ],
    stats: { new: [5, 18], reply: [96, 9], ready: [11, 640] },
    summary: "3 services matched · 1 quote reviewed",
  },
  {
    pageTitle: "Follow-up queue",
    heading: "Nothing goes quiet after the quote",
    paragraph: [
      { text: "Reminders and " },
      { text: "automatic follow-ups", className: "why-ink-link" },
      { text: " keep the job moving." },
    ],
    removed: "Good leads go cold without a reminder.",
    steps: [
      {
        icon: Clock3,
        runningLabel: "Checking quote status…",
        doneLabel: "Quote viewed twice",
        result: "Customer opened it yesterday",
      },
      {
        icon: Mail,
        runningLabel: "Scheduling a follow-up…",
        doneLabel: "Follow-up scheduled",
        result: "Tomorrow at 9:00 AM",
      },
      {
        icon: CircleCheck,
        runningLabel: "Watching for acceptance…",
        doneLabel: "Accepted and connected",
        result: "Invoice ready in one step",
      },
      {
        icon: Sparkles,
        runningLabel: "Updating the record…",
        doneLabel: "Record updated",
        result: "Payment marked as manual",
      },
    ],
    stats: { new: [8, 32], reply: [48, 6], ready: [7, 310] },
    summary: "2 views · 1 follow-up · 1 accepted",
  },
];

export function nextJob(index: number) {
  return (index + 1) % agentJobs.length;
}

export function typedLength(job: AgentJob) {
  return (
    job.heading.length +
    job.paragraph.reduce((total, part) => total + part.text.length, 0)
  );
}
