"use client";

import { useEffect, useRef } from "react";

import { toast } from "@/components/shared/notify";

/**
 * Detects deploys that replaced the running build under an open tab.
 * Stale tabs keep dead JS chunks: buttons stop responding with no
 * visible error (observed repeatedly during rolling preview
 * redeploys). When the server-reported build id moves on, offer a
 * reload instead of leaving the owner clicking inert controls.
 * Checks run on window focus and on an interval; never auto-reloads,
 * so unsaved form work is never discarded silently.
 */
export function BuildWatchdog({ buildId }: { buildId: string | null }) {
  const notifiedRef = useRef(false);

  useEffect(() => {
    if (!buildId || buildId === "dev") {
      return;
    }

    let cancelled = false;

    async function check() {
      if (cancelled || notifiedRef.current) {
        return;
      }
      if (document.visibilityState === "hidden") {
        return;
      }

      try {
        const response = await fetch("/api/version", { cache: "no-store" });
        if (!response.ok) {
          return;
        }
        const data = (await response.json()) as { buildId?: string };
        if (data.buildId && data.buildId !== buildId) {
          notifiedRef.current = true;
          toast.warning("A new version of Requo is available.", {
            id: "build-watchdog",
            duration: 15 * 60_000,
            actions: [
              {
                label: "Reload",
                onClick: () => window.location.reload(),
              },
            ],
          });
        }
      } catch {
        // Offline or transient — the next focus/interval check retries.
      }
    }

    const onFocus = () => {
      void check();
    };
    window.addEventListener("focus", onFocus);
    const interval = window.setInterval(() => {
      void check();
    }, 120_000);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
      window.clearInterval(interval);
    };
  }, [buildId]);

  return null;
}
