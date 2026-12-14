"use client";

import {
  useEffect,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";

import {
  getBusinessHomePath,
  getBusinessInquiryPath,
  getBusinessQuotePath,
} from "@/features/businesses/routes";
import type {
  BusinessNotificationBellView,
  BusinessNotificationItem,
} from "@/features/notifications/types";
import { isNotificationUnread } from "@/features/notifications/utils";

import {
  createRealtimeChannelId,
  type RealtimeChannel,
  type RealtimeInquiryRow,
  type RealtimeNotificationRow,
  type RealtimeNotificationStateRow,
  type SupabaseBrowserClient,
} from "./dashboard-notification-bell-shared";

/**
 * Delayed-connect realtime subscription for the notification bell:
 * connects after idle/hydration, applies INSERT/state rows locally,
 * and refreshes the realtime auth token before expiry.
 */
export function useNotificationRealtime({
  businessId,
  businessSlug,
  userId,
  supabaseRef,
  refreshTimerRef,
  setView,
  applyReadWatermark,
  scheduleRefresh,
}: {
  businessId: string;
  businessSlug: string;
  userId: string;
  supabaseRef: RefObject<SupabaseBrowserClient | null>;
  refreshTimerRef: RefObject<number | null>;
  setView: Dispatch<SetStateAction<BusinessNotificationBellView>>;
  applyReadWatermark: (nextLastReadAt: string) => void;
  scheduleRefresh: () => void;
}) {
  const [shouldConnectRealtime, setShouldConnectRealtime] = useState(false);

  useEffect(() => {
    // Delay realtime connection until after initial paint + hydration settles.
    // The server-rendered `initialView` is the source of truth for the first
    // ~1.5s. Notifications emitted in this brief window will be picked up by
    // the fallback visibility-change refresh below.
    if (shouldConnectRealtime) {
      return;
    }

    const id = window.requestIdleCallback
      ? window.requestIdleCallback(() => setShouldConnectRealtime(true), { timeout: 1800 })
      : window.setTimeout(() => setShouldConnectRealtime(true), 1200);

    return () => {
      if (window.cancelIdleCallback) {
        window.cancelIdleCallback(id as number);
      } else {
        window.clearTimeout(id as number);
      }
    };
  }, [shouldConnectRealtime]);

  useEffect(() => {
    if (!shouldConnectRealtime) {
      return;
    }

    let isActive = true;
    // Supabase reuses channels by topic and `removeChannel()` is async, so a
    // remount can observe the previous run's still-subscribed channel. A
    // unique topic per effect run keeps listener registration independent.
    const channelId = createRealtimeChannelId();
    let notificationChannel: RealtimeChannel | null = null;
    let stateChannel: RealtimeChannel | null = null;
    let inquiryChannel: RealtimeChannel | null = null;

    function clearRefreshTimer() {
      if (refreshTimerRef.current) {
        window.clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
    }

    function scheduleTokenRefresh(expiresAt: string) {
      clearRefreshTimer();

      const refreshInMs = Math.max(
        new Date(expiresAt).getTime() - Date.now() - 60_000,
        30_000,
      );

      refreshTimerRef.current = window.setTimeout(() => {
        void refreshRealtimeAuth();
      }, refreshInMs);
    }

    async function fetchRealtimeToken() {
      const response = await fetch("/api/business/notifications/realtime-token", {
        cache: "no-store",
      });

      if (!response.ok) {
        return null;
      }

      return (await response.json()) as {
        expiresAt: string;
        token: string;
      };
    }

    async function getSupabase() {
      if (supabaseRef.current) {
        return supabaseRef.current;
      }

      const { createSupabaseBrowserClient } = await import(
        "@/lib/supabase/browser"
      );
      const nextClient = createSupabaseBrowserClient();
      supabaseRef.current = nextClient;
      return nextClient;
    }

    async function refreshRealtimeAuth() {
      const nextToken = await fetchRealtimeToken();

      if (!nextToken || !isActive) {
        return;
      }

      const supabase = await getSupabase();

      if (!isActive) {
        return;
      }

      await supabase.realtime.setAuth(nextToken.token);
      scheduleTokenRefresh(nextToken.expiresAt);
    }

    async function connectRealtime() {
      const nextToken = await fetchRealtimeToken();

      if (!nextToken || !isActive) {
        return;
      }

      const supabase = await getSupabase();

      if (!isActive) {
        return;
      }

      await supabase.realtime.setAuth(nextToken.token);

      // The effect may have been cleaned up while setAuth was in flight. Do not
      // create channels that the cleanup has already passed.
      if (!isActive) {
        return;
      }

      const handleRealtimeNotification = (row: RealtimeNotificationRow) => {
        setView((currentView) => {
          if (currentView.items.some((item) => item.id === row.id)) {
            return currentView;
          }

          const unread = isNotificationUnread(
            row.created_at,
            currentView.lastReadAt,
          );
          const nextItem: BusinessNotificationItem = {
            id: row.id,
            type: row.type,
            title: row.title,
            summary: row.summary,
            href: row.quote_id
              ? getBusinessQuotePath(businessSlug, row.quote_id)
              : row.inquiry_id
                ? getBusinessInquiryPath(businessSlug, row.inquiry_id)
                : getBusinessHomePath(businessSlug),
            createdAt: row.created_at,
            unread,
          };

          return {
            items: [nextItem, ...currentView.items],
            unreadCount: currentView.unreadCount + (unread ? 1 : 0),
            lastReadAt: currentView.lastReadAt,
            hasMore: currentView.hasMore,
          };
        });

        scheduleRefresh();
      };

      const handleRealtimeState = (row: RealtimeNotificationStateRow) => {
        if (!row.last_read_at) {
          return;
        }

        applyReadWatermark(row.last_read_at);
      };

      const handleSubscribeStatus = (label: string) => (status: string) => {
        if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          // Surface subscription failures so they are not silent. When these
          // fire, the fallback polling + visibility refresh below still keeps
          // the bell accurate — realtime just won't be instant.
          console.warn(
            `[notifications] realtime channel "${label}" ${status}`,
          );
        }
      };

      notificationChannel = supabase
        .channel(`business-notifications:${businessId}:${userId}:${channelId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            filter: `business_id=eq.${businessId}`,
            schema: "public",
            table: "business_notifications",
          },
          (payload) => {
            handleRealtimeNotification(payload.new as RealtimeNotificationRow);
          },
        )
        .subscribe(handleSubscribeStatus("business_notifications"));

      stateChannel = supabase
        .channel(`business-notification-states:${businessId}:${userId}:${channelId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            filter: `business_id=eq.${businessId}`,
            schema: "public",
            table: "business_notification_states",
          },
          (payload) => {
            handleRealtimeState(payload.new as RealtimeNotificationStateRow);
          },
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            filter: `business_id=eq.${businessId}`,
            schema: "public",
            table: "business_notification_states",
          },
          (payload) => {
            handleRealtimeState(payload.new as RealtimeNotificationStateRow);
          },
        )
        .subscribe(handleSubscribeStatus("business_notification_states"));

      inquiryChannel = supabase
        .channel(`business-inquiries:${businessId}:${userId}:${channelId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            filter: `business_id=eq.${businessId}`,
            schema: "public",
            table: "inquiries",
          },
          (payload) => {
            const row = payload.new as RealtimeInquiryRow;

            if (row.id) {
              scheduleRefresh();
            }
          },
        )
        .subscribe(handleSubscribeStatus("inquiries"));

      scheduleTokenRefresh(nextToken.expiresAt);
    }

    void connectRealtime().catch((error) => {
      if (isActive) {
        console.warn("[notifications] realtime connection failed", error);
      }
    });

    return () => {
      isActive = false;
      clearRefreshTimer();
      const supabase = supabaseRef.current;

      if (supabase && notificationChannel) {
        void supabase.removeChannel(notificationChannel);
      }

      if (supabase && stateChannel) {
        void supabase.removeChannel(stateChannel);
      }

      if (supabase && inquiryChannel) {
        void supabase.removeChannel(inquiryChannel);
      }
    };
  }, [
    applyReadWatermark,
    businessId,
    businessSlug,
    refreshTimerRef,
    scheduleRefresh,
    setView,
    shouldConnectRealtime,
    supabaseRef,
    userId,
  ]);
}

  // Fallback refresh: if realtime is not configured, rejected, or degraded
  // (bad JWT, missing publication, RLS blocking events, flaky connection),
  // the bell must still pick up new notifications within a reasonable window.
  // We soft-refresh the route on tab visibility change and on a slow interval.
  export function useNotificationFallbackRefresh(scheduleRefresh: () => void) {
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const POLL_INTERVAL_MS = 45_000;
    let lastRefreshAt = Date.now();

    const maybeRefresh = () => {
      // Debounce so we don't spam refresh when realtime is also active.
      if (Date.now() - lastRefreshAt < 5_000) {
        return;
      }

      lastRefreshAt = Date.now();
      scheduleRefresh();
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        maybeRefresh();
      }
    };

    const handleFocus = () => {
      maybeRefresh();
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        maybeRefresh();
      }
    }, POLL_INTERVAL_MS);

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleFocus);
    };
  }, [scheduleRefresh]);}
