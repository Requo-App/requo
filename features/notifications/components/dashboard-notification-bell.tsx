"use client";

import { useCallback, useRef, useState, useTransition } from "react";
import { Bell } from "lucide-react";

import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";
import { useProgressRouter } from "@/hooks/use-progress-router";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { isNotificationUnread } from "@/features/notifications/utils";

import { NotificationPanelContent } from "./dashboard-notification-bell-panel";
import {
  useNotificationFallbackRefresh,
  useNotificationRealtime,
} from "./dashboard-notification-bell-realtime";
import { useNotificationActions } from "./dashboard-notification-bell-actions";
import type {
  DashboardNotificationBellProps,
  SupabaseBrowserClient,
} from "./dashboard-notification-bell-shared";

export function DashboardNotificationBell({
  businessId,
  businessSlug,
  initialView,
  userId,
}: DashboardNotificationBellProps) {
  const isMobile = useIsMobile();
  const progressRouter = useProgressRouter();
  const { scheduleRefresh } = useDeferredRefresh();
  const supabaseRef = useRef<SupabaseBrowserClient | null>(null);
  const refreshTimerRef = useRef<number | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isLoadingMore, startLoadMore] = useTransition();
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState({
    ...initialView,
    hasMore: initialView.hasMore ?? false,
  });
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const loadMoreInFlightRef = useRef(false);

  const applyReadWatermark = useCallback((nextLastReadAt: string) => {
    setView((currentView) => {
      const items = currentView.items.map((item) => ({
        ...item,
        unread: isNotificationUnread(item.createdAt, nextLastReadAt),
      }));

      return {
        items,
        unreadCount: items.filter((item) => item.unread).length,
        lastReadAt: nextLastReadAt,
        hasMore: currentView.hasMore,
      };
    });
  }, [setView]);

  function markSingleNotificationRead(itemId: string) {
    setView((currentView) => {
      let didUpdate = false;
      const items = currentView.items.map((item) => {
        if (item.id !== itemId || !item.unread) {
          return item;
        }

        didUpdate = true;
        return { ...item, unread: false };
      });

      if (!didUpdate) {
        return currentView;
      }

      return {
        ...currentView,
        items,
        unreadCount: Math.max(0, currentView.unreadCount - 1),
        hasMore: currentView.hasMore,
      };
    });
  }

  const { handleNotificationScroll, markAllRead, openNotification } =
    useNotificationActions({
      businessSlug,
      view,
      setView,
      applyReadWatermark,
      markSingleNotificationRead,
      scheduleRefresh,
      startTransition,
      startLoadMore,
      isLoadingMore,
      loadMoreInFlightRef,
      scrollViewportRef,
      progressRouter,
      setIsOpen,
    });

  useNotificationRealtime({
    businessId,
    businessSlug,
    userId,
    supabaseRef,
    refreshTimerRef,
    setView,
    applyReadWatermark,
    scheduleRefresh,
  });

  useNotificationFallbackRefresh(scheduleRefresh);

  const trigger = (
    <Button
      aria-label={
        view.unreadCount
          ? `${view.unreadCount} unread notifications`
          : "Notifications"
      }
      className="relative"
      size="icon-sm"
      type="button"
      variant="ghost"
    >
      <Bell className="size-4" />
      {view.unreadCount ? (
        <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-foreground px-1.5 py-0.5 text-xs font-semibold leading-none text-background shadow-sm">
          {view.unreadCount > 99 ? "99+" : view.unreadCount}
        </span>
      ) : null}
    </Button>
  );

  const notificationContent = (
    <NotificationPanelContent
      businessSlug={businessSlug}
      handleNotificationScroll={handleNotificationScroll}
      isLoadingMore={isLoadingMore}
      isMobile={isMobile}
      isPending={isPending}
      markAllRead={markAllRead}
      openNotification={openNotification}
      scrollViewportRef={scrollViewportRef}
      setIsOpen={setIsOpen}
      view={view}
    />
  );

  if (isMobile) {
    return (
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent
          className="data-[side=bottom]:h-[min(34rem,calc(100dvh-0.75rem))] rounded-t-2xl"
          side="bottom"
          showCloseButton={false}
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Notifications</SheetTitle>
          </SheetHeader>
          <SheetBody className="gap-0 overflow-hidden p-0">
            {notificationContent}
          </SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Popover modal={false} onOpenChange={setIsOpen} open={isOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[min(25rem,calc(100vw-1.5rem))] rounded-2xl p-0"
        sideOffset={10}
      >
        {notificationContent}
      </PopoverContent>
    </Popover>
  );
}
