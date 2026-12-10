/** Admin quote detail formatting helpers: dates and auto-follow-up description. */

import type { AdminQuoteDetailCore } from "@/features/admin/types";

export function formatDateTime(value: Date | null): string {
  if (!value) {
    return "—";
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDate(value: Date | null): string {
  if (!value) {
    return "—";
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function describeAutoFollowUp(detail: AdminQuoteDetailCore): string {
  const { autoFollowUp } = detail;

  if (!autoFollowUp.enabled && autoFollowUp.attempts === 0) {
    return "Disabled — no automatic follow-ups will send.";
  }

  const parts = [
    autoFollowUp.enabled ? "Enabled" : "Stopped",
    `every ${autoFollowUp.delayDays} ${autoFollowUp.delayDays === 1 ? "day" : "days"}`,
    `${autoFollowUp.attempts} of ${autoFollowUp.maxAttempts} sent`,
  ];

  if (autoFollowUp.lastSentAt) {
    parts.push(`last sent ${formatDateTime(autoFollowUp.lastSentAt)}`);
  }

  if (autoFollowUp.stoppedAt) {
    parts.push(`stopped ${formatDateTime(autoFollowUp.stoppedAt)}`);
  }

  return `${parts.join(" · ")}.`;
}

