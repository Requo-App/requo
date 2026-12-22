"use client";

import { Smartphone } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

import type { PushSetupState } from "./business-notification-settings-form-config";

/* ── Push Status Banner ──────────────────────────────────────────────────── */

export function PushBrowserStatus({
  busy,
  isSendingTest,
  selectedPushCount,
  setupState,
  onEnable,
  onSendTest,
}: {
  busy: boolean;
  isSendingTest: boolean;
  selectedPushCount: number;
  setupState: PushSetupState;
  onEnable: () => void;
  onSendTest: () => void;
}) {
  if (selectedPushCount === 0) {
    return null;
  }

  if (setupState === "ready") {
    return (
      <Alert role="status">
        <Smartphone />
        <AlertTitle>Push is enabled on this browser</AlertTitle>
        <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Send a test notification to confirm this browser receives pushes.
          </span>
          <Button
            className="w-fit"
            disabled={isSendingTest}
            onClick={onSendTest}
            size="sm"
            type="button"
            variant="outline"
          >
            {isSendingTest ? (
              <>
                <Spinner data-icon="inline-start" aria-hidden="true" />
                Sending...
              </>
            ) : (
              "Send test notification"
            )}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const statusContent = getPushStatusContent(setupState);
  const canEnable = setupState === "needs-enable";

  return (
    <Alert role="status">
      <Smartphone />
      <AlertTitle>{statusContent.title}</AlertTitle>
      <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span>{statusContent.description}</span>
        {canEnable ? (
          <Button
            className="w-fit"
            disabled={busy}
            onClick={onEnable}
            size="sm"
            type="button"
            variant="outline"
          >
            {busy ? (
              <>
                <Spinner data-icon="inline-start" aria-hidden="true" />
                Enabling...
              </>
            ) : (
              "Enable this browser"
            )}
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}

function getPushStatusContent(setupState: PushSetupState) {
  switch (setupState) {
    case "blocked":
      return {
        title: "Push is blocked in this browser",
        description:
          "Allow notifications in your browser settings before enabling push here.",
      };
    case "not-configured":
      return {
        title: "Push notifications aren't available yet",
        description:
          "Push alerts aren't set up for this workspace yet. In-app notifications still work as usual.",
      };
    case "unsupported":
      return {
        title: "Push is unavailable in this browser",
        description:
          "Use a browser with service worker and notification support for push alerts.",
      };
    case "checking":
      return {
        title: "Checking browser push",
        description: "Confirming this browser can receive push notifications.",
      };
    case "needs-enable":
    case "ready":
      return {
        title: "Enable push on this browser",
        description:
          "This browser needs notification permission before it can receive push alerts.",
      };
  }
}
