"use client";

import type { Dispatch, RefObject, SetStateAction } from "react";
import { CheckCheck, Inbox } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { getBusinessNotificationsPath } from "@/features/businesses/routes";
import type {
  BusinessNotificationBellView,
  BusinessNotificationItem,
} from "@/features/notifications/types";
import {
  formatNotificationDateTime,
  formatRelativeNotificationTime,
} from "@/features/notifications/utils";
import { cn } from "@/lib/utils";

import { getNotificationIcon } from "./dashboard-notification-bell-shared";

/** Notification panel content (header, scrollable list, footer) shared by the mobile sheet and desktop popover. */

export function NotificationPanelContent({
  view,
  isPending,
  isMobile,
  isLoadingMore,
  businessSlug,
  scrollViewportRef,
  setIsOpen,
  markAllRead,
  handleNotificationScroll,
  openNotification,
}: {
  view: BusinessNotificationBellView;
  isPending: boolean;
  isMobile: boolean;
  isLoadingMore: boolean;
  businessSlug: string;
  scrollViewportRef: RefObject<HTMLDivElement | null>;
  setIsOpen: Dispatch<SetStateAction<boolean>>;
  markAllRead: () => void;
  handleNotificationScroll: () => void;
  openNotification: (item: BusinessNotificationItem) => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between gap-3 px-4 py-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">Notifications</p>
          <p className="text-xs text-muted-foreground">
            {view.unreadCount
              ? `${view.unreadCount} unread in this business`
              : "You're all caught up"}
          </p>
        </div>
        <Button
          disabled={!view.unreadCount || isPending}
          onClick={markAllRead}
          size="sm"
          type="button"
          variant="ghost"
        >
          <CheckCheck data-icon="inline-start" />
          Mark all read
        </Button>
      </div>
      <Separator />
      <div
        ref={scrollViewportRef}
        className={cn(
          "overscroll-contain",
          isMobile
            ? // The sheet body owns the height; this is the only scroll
              // container on mobile, so drop the nested max-height viewport.
              "min-h-0 flex-1 overflow-y-auto"
            : "max-h-[min(26rem,calc(100dvh-11rem))] overflow-y-auto sm:max-h-[26rem]",
        )}
        onScroll={handleNotificationScroll}
      >
        {view.items.length ? (
          <div className="flex flex-col p-2">
            {view.items.map((item) => {
              const Icon = getNotificationIcon(item.type);

              return (
                <button
                  className={cn(
                    "flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-accent/45",
                    item.unread ? "bg-accent/20" : "bg-transparent",
                  )}
                  key={item.id}
                  onClick={() => openNotification(item)}
                  type="button"
                >
                  <div
                    className={cn(
                      "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-muted text-muted-foreground",
                      item.unread && "border-primary/15 bg-primary/8 text-primary-ink",
                    )}
                  >
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                      <p
                        className={cn(
                          "min-w-0 break-words text-sm leading-5 text-foreground",
                          item.unread ? "font-semibold" : "font-medium",
                        )}
                      >
                        {item.title}
                      </p>
                      {isMobile ? (
                        <span className="shrink-0 text-xs font-medium text-muted-foreground">
                          {formatRelativeNotificationTime(item.createdAt)}
                        </span>
                      ) : (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              className="shrink-0 text-xs font-medium text-muted-foreground"
                            >
                              {formatRelativeNotificationTime(item.createdAt)}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>{formatNotificationDateTime(item.createdAt)}</TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                    <p className="mt-1 break-words text-sm leading-5 text-muted-foreground">
                      {item.summary}
                    </p>
                  </div>
                </button>
              );
            })}
            {view.hasMore ? (
              <div className="flex justify-center py-3">
                {isLoadingMore ? (
                  <span className="text-xs text-muted-foreground">Loading…</span>
                ) : (
                  <span className="sr-only">Scroll for more</span>
                )}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="p-4">
            <Empty className="min-h-56 border-none bg-transparent p-6 shadow-none">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Inbox />
                </EmptyMedia>
                <EmptyTitle>No notifications yet</EmptyTitle>
                <EmptyDescription>
                  New inquiries, quote responses, and follow-up activity will appear here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        )}
      </div>
      <Separator />
      <div className="px-4 py-3">
        <Button
          asChild
          className="w-full"
          onClick={() => setIsOpen(false)}
          size="sm"
          variant="ghost"
        >
          <Link href={getBusinessNotificationsPath(businessSlug)}>
            View all notifications
          </Link>
        </Button>
      </div>
    </>
  );
}
