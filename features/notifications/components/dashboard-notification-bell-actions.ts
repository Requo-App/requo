"use client";

import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  type TransitionStartFunction,
} from "react";

import {
  loadMoreBusinessNotificationsAction,
  markBusinessNotificationReadAction,
  markBusinessNotificationsReadAction,
} from "@/features/notifications/actions";
import type {
  BusinessNotificationBellView,
  BusinessNotificationItem,
} from "@/features/notifications/types";

/**
 * Notification panel actions: infinite-scroll loading, mark-all-read,
 * and open-navigation with optimistic read-state updates.
 */
export function useNotificationActions({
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
}: {
  businessSlug: string;
  view: BusinessNotificationBellView;
  setView: Dispatch<SetStateAction<BusinessNotificationBellView>>;
  applyReadWatermark: (nextLastReadAt: string) => void;
  markSingleNotificationRead: (itemId: string) => void;
  scheduleRefresh: () => void;
  startTransition: TransitionStartFunction;
  startLoadMore: TransitionStartFunction;
  isLoadingMore: boolean;
  loadMoreInFlightRef: RefObject<boolean>;
  scrollViewportRef: RefObject<HTMLDivElement | null>;
  progressRouter: { push: (href: string) => void };
  setIsOpen: Dispatch<SetStateAction<boolean>>;
}) {
  // Plain closure (not useCallback): only the scroll handler below uses
  // this, and the React Compiler cannot preserve manual memoization
  // across the extracted-hook boundary.
  function loadOlderNotifications() {
    if (!view.hasMore || loadMoreInFlightRef.current || isLoadingMore) {
      return;
    }

    const oldest = view.items[view.items.length - 1];

    if (!oldest) {
      return;
    }

    loadMoreInFlightRef.current = true;

    startLoadMore(async () => {
      const result = await loadMoreBusinessNotificationsAction(
        businessSlug,
        oldest.createdAt,
        oldest.id,
        view.lastReadAt,
      );

      loadMoreInFlightRef.current = false;

      if (!result.ok) {
        console.error(result.error);
        return;
      }

      setView((current) => {
        const existingIds = new Set(current.items.map((item) => item.id));
        const merged = [
          ...current.items,
          ...result.items.filter((item) => !existingIds.has(item.id)),
        ];

        return {
          ...current,
          items: merged,
          hasMore: result.hasMore,
        };
      });
    });
  }

  function handleNotificationScroll() {
    const el = scrollViewportRef.current;

    if (!el || !view.hasMore || loadMoreInFlightRef.current || isLoadingMore) {
      return;
    }

    const thresholdPx = 80;
    const nearBottom =
      el.scrollTop + el.clientHeight >= el.scrollHeight - thresholdPx;

    if (nearBottom) {
      loadOlderNotifications();
    }
  }

  function markAllRead() {
    const newestNotification = view.items[0];

    if (!newestNotification) {
      return;
    }

    const previousView = view;

    applyReadWatermark(newestNotification.createdAt);

    startTransition(async () => {
      const result = await markBusinessNotificationsReadAction(
        businessSlug,
        newestNotification.createdAt,
      );

      if (!result.ok) {
        console.error(result.error);
        setView(previousView);
        scheduleRefresh();
        return;
      }

      applyReadWatermark(result.lastReadAt);
    });
  }

  function openNotification(item: BusinessNotificationItem) {
    setIsOpen(false);

    if (item.unread) {
      const previousView = view;
      markSingleNotificationRead(item.id);

      startTransition(async () => {
        const result = await markBusinessNotificationReadAction(
          businessSlug,
          item.id,
        );

        if (!result.ok) {
          console.error(result.error);
          setView(previousView);
        }
      });
    }

    progressRouter.push(item.href);
  }
  return { handleNotificationScroll, markAllRead, openNotification };
}
