"use client";

/** Shared types, board columns/reducer, quote-status guard, and channel icon for the follow-up board. */

import {
  AlertTriangle,
  Clock,
  Mail,
  MessageSquare,
  Phone,
  Sunrise,
} from "lucide-react";

import type { QuoteStatus } from "@/features/quotes/types";
import { quoteStatuses } from "@/features/quotes/types";
import type { FollowUpChannel, FollowUpView } from "@/features/follow-ups/types";
import type { FollowUpActivityItem } from "@/features/follow-ups/types";
import { cn } from "@/lib/utils";

const quoteStatusSet = new Set<string>(quoteStatuses);

export function isQuoteStatus(value: string | null | undefined): value is QuoteStatus {
  return typeof value === "string" && quoteStatusSet.has(value);
}

export type AutoSequenceItem = Extract<
  FollowUpActivityItem,
  { kind: "auto_sequence" }
>;

export type BoardColumns = {
  overdue: FollowUpView[];
  dueToday: FollowUpView[];
  upcoming: FollowUpView[];
};

export type BoardColumnKey = keyof BoardColumns;

export type BoardAction =
  | { type: "remove"; id: string }
  | { type: "restore"; followUp: FollowUpView; column: BoardColumnKey };

export const columns = [  {
    key: "overdue" as const,
    label: "Needs attention now",
    icon: <AlertTriangle className="size-4 text-destructive-ink" />,
    collapsedLimit: 8,
  },
  {
    key: "dueToday" as const,
    label: "Due today",
    icon: <Sunrise className="size-4 text-primary-ink" />,
    collapsedLimit: 8,
  },
  {
    key: "upcoming" as const,
    label: "Upcoming",
    icon: <Clock className="size-4 text-muted-foreground" />,
    collapsedLimit: 8,
  },
];

export function findFollowUpInBoard(board: BoardColumns, id: string) {
  for (const key of ["overdue", "dueToday", "upcoming"] as const) {
    const followUp = board[key].find((item) => item.id === id);
    if (followUp) {
      return { followUp, column: key };
    }
  }

  return null;
}

export function boardReducer(current: BoardColumns, action: BoardAction): BoardColumns {
  switch (action.type) {
    case "remove":
      return {
        overdue: current.overdue.filter((item) => item.id !== action.id),
        dueToday: current.dueToday.filter((item) => item.id !== action.id),
        upcoming: current.upcoming.filter((item) => item.id !== action.id),
      };
    case "restore": {
      if (current[action.column].some((item) => item.id === action.followUp.id)) {
        return current;
      }

      return {
        ...current,
        [action.column]: [...current[action.column], action.followUp],
      };
    }
    default:
      return current;
  }
}

export function ChannelIcon({ channel, className }: { channel: FollowUpChannel; className?: string }) {  switch (channel) {
    case "email":
      return <Mail className={cn("size-3", className)} aria-hidden="true" />;
    case "phone":
      return <Phone className={cn("size-3", className)} aria-hidden="true" />;
    default:
      return <MessageSquare className={cn("size-3", className)} aria-hidden="true" />;
  }
}

