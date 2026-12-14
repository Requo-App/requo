"use client";

import { Mail, MessageSquare, Phone } from "lucide-react";

import {
  getBusinessInquiryPath,
  getBusinessQuotePath,
} from "@/features/businesses/routes";
import type { TeamMemberOption } from "@/features/follow-ups/components/follow-up-reassign-dialog";
import type {
  FollowUpChannel,
  FollowUpCompleteActionState,
  FollowUpDeleteActionState,
  FollowUpEditActionState,
  FollowUpRecordActionState,
  FollowUpRescheduleActionState,
  FollowUpSnoozeActionState,
  FollowUpView,
} from "@/features/follow-ups/types";
import type { MotionState } from "@/hooks/use-animated-list";
import { cn } from "@/lib/utils";

export function getFollowUpRelatedHref(
  businessSlug: string,
  followUp: FollowUpView,
) {
  return followUp.related.kind === "quote"
    ? getBusinessQuotePath(businessSlug, followUp.related.id)
    : getBusinessInquiryPath(businessSlug, followUp.related.id);
}

export function ChannelIcon({
  channel,
  className,
}: {
  channel: FollowUpChannel;
  className?: string;
}) {
  switch (channel) {
    case "email":
      return <Mail className={cn("size-3", className)} aria-hidden="true" />;
    case "phone":
      return <Phone className={cn("size-3", className)} aria-hidden="true" />;
    default:
      return (
        <MessageSquare className={cn("size-3", className)} aria-hidden="true" />
      );
  }
}

export type FollowUpItemProps = {
  businessSlug: string;
  businessName?: string;
  className?: string;
  compact?: boolean;
  followUp: FollowUpView;
  members?: TeamMemberOption[];
  showMessage?: boolean;
  aiTone?: "balanced" | "warm" | "direct" | "formal";
  motionState?: MotionState;
  itemRef?: (node: HTMLElement | null) => void;
  onOptimisticRemove?: () => void;
  completeAction?: (
    state: FollowUpCompleteActionState,
    formData: FormData,
  ) => Promise<FollowUpCompleteActionState>;
  skipAction?: (
    state: FollowUpRecordActionState,
    formData: FormData,
  ) => Promise<FollowUpRecordActionState>;
  rescheduleAction?: (
    state: FollowUpRescheduleActionState,
    formData: FormData,
  ) => Promise<FollowUpRescheduleActionState>;
  snoozeAction?: (
    state: FollowUpSnoozeActionState,
    formData: FormData,
  ) => Promise<FollowUpSnoozeActionState>;
  editAction?: (
    state: FollowUpEditActionState,
    formData: FormData,
  ) => Promise<FollowUpEditActionState>;
  deleteAction?: (
    state: FollowUpDeleteActionState,
    formData: FormData,
  ) => Promise<FollowUpDeleteActionState>;
  reassignAction?: (
    state: {
      error?: string;
      success?: string;
      fieldErrors?: Record<string, string[] | undefined>;
    },
    formData: FormData,
  ) => Promise<{
    error?: string;
    success?: string;
    fieldErrors?: Record<string, string[] | undefined>;
  }>;
};
