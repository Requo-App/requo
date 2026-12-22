"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "@/components/shared/notify";

import {
  getExistingPushSubscription,
  getPushPermission,
  isPushConfiguredForClient,
  isPushSupported,
  removePushSubscription,
  savePushSubscription,
  subscribeToPush,
} from "@/features/notifications/push-client";
import { GeneralSettingsSection } from "@/features/settings/components/business-settings-form/section";

import {
  allFieldKeys,
  inAppToggles,
  isPushFieldKey,
  pushFieldKeys,
  pushToggles,
  type BusinessNotificationSettingsFormProps,
  type NotificationFieldKey,
  type PushSetupState,
} from "./business-notification-settings-form-config";
import { PushBrowserStatus } from "./business-notification-settings-form-push";
import { NotificationToggleRow } from "./business-notification-settings-form-row";

/* ── Component ───────────────────────────────────────────────────────────── */

export function BusinessNotificationSettingsForm({
  action,
  sendTestPushAction,
  businessId,
  settings,
}: BusinessNotificationSettingsFormProps) {
  const [values, setValues] = useState<Record<NotificationFieldKey, boolean>>(
    () => {
      const initial = {} as Record<NotificationFieldKey, boolean>;
      for (const key of allFieldKeys) {
        initial[key] = settings[key];
      }
      return initial;
    },
  );
  const [pushSetupState, setPushSetupState] =
    useState<PushSetupState>("checking");
  const [pushEndpoint, setPushEndpoint] = useState<string | null>(null);
  const [isEnablingBrowserPush, setIsEnablingBrowserPush] = useState(false);
  const [isSendingTestPush, setIsSendingTestPush] = useState(false);
  const [_isSaving, startTransition] = useTransition();
  const valuesRef = useRef(values);
  valuesRef.current = values;

  const selectedPushCount = pushFieldKeys.filter((key) => values[key]).length;

  const removePushForBusiness = useCallback(
    async (endpoint?: string | null) => {
      const existingEndpoint =
        endpoint ??
        pushEndpoint ??
        (await getExistingPushSubscription())?.endpoint;

      if (!existingEndpoint) {
        return;
      }

      await removePushSubscription(existingEndpoint, businessId);
    },
    [businessId, pushEndpoint],
  );

  const refreshPushSetupState = useCallback(async () => {
    if (!isPushConfiguredForClient()) {
      setPushSetupState("not-configured");
      setPushEndpoint(null);
      return;
    }

    if (!isPushSupported()) {
      setPushSetupState("unsupported");
      setPushEndpoint(null);
      return;
    }

    const permission = getPushPermission();

    if (permission === "denied") {
      setPushSetupState("blocked");
      setPushEndpoint(null);
      return;
    }

    if (permission !== "granted") {
      setPushSetupState("needs-enable");
      setPushEndpoint(null);
      return;
    }

    const subscription = await getExistingPushSubscription();

    if (!subscription) {
      setPushSetupState("needs-enable");
      setPushEndpoint(null);
      return;
    }

    if (selectedPushCount > 0) {
      const saved = await savePushSubscription(subscription, businessId);

      if (!saved) {
        setPushSetupState("needs-enable");
        setPushEndpoint(null);
        return;
      }
    }

    setPushEndpoint(subscription.endpoint);
    setPushSetupState("ready");
  }, [businessId, selectedPushCount]);

  useEffect(() => {
    let isCancelled = false;

    async function refresh() {
      await refreshPushSetupState();
      if (isCancelled) return;
    }

    void refresh();
    return () => { isCancelled = true; };
  }, [refreshPushSetupState]);

  // Auto-save: submit current values to server action
  function saveValues(nextValues: Record<NotificationFieldKey, boolean>) {
    startTransition(async () => {
      const formData = new FormData();
      for (const key of allFieldKeys) {
        formData.set(key, nextValues[key] ? "on" : "off");
      }

      const result = await action({}, formData);

      if (result.error) {
        toast.error(result.error);
      }

      // If all push disabled, clean up subscription
      const nextPushCount = pushFieldKeys.filter((k) => nextValues[k]).length;
      if (nextPushCount === 0) {
        void removePushForBusiness();
      }
    });
  }

  async function enablePushForBrowser(): Promise<boolean> {
    if (!isPushConfiguredForClient()) {
      setPushSetupState("not-configured");
      toast.error(
        "Push notifications aren't available right now. In-app notifications still work.",
      );
      return false;
    }

    if (!isPushSupported()) {
      setPushSetupState("unsupported");
      toast.error("This browser does not support push notifications.");
      return false;
    }

    const currentPermission = getPushPermission();

    if (currentPermission === "denied") {
      setPushSetupState("blocked");
      toast.error("Browser notifications are blocked. Allow them in browser settings first.");
      return false;
    }

    setIsEnablingBrowserPush(true);

    try {
      const subscription = await subscribeToPush();

      if (!subscription) {
        setPushSetupState("needs-enable");
        toast.error(
          currentPermission === "default"
            ? "Notification permission was not granted."
            : "Could not create a push subscription. Try refreshing the page.",
        );
        return false;
      }

      const saved = await savePushSubscription(subscription, businessId);

      if (!saved) {
        setPushSetupState("needs-enable");
        toast.error("We could not save this browser for push notifications.");
        return false;
      }

      setPushEndpoint(subscription.endpoint);
      setPushSetupState("ready");
      if (currentPermission === "default") {
        toast.success("Push notifications enabled for this browser.");
      }
      return true;
    } finally {
      setIsEnablingBrowserPush(false);
    }
  }

  async function handleToggle(
    fieldKey: NotificationFieldKey,
    nextValue: boolean,
  ) {
    // For push fields being enabled, always ensure a fresh subscription
    if (isPushFieldKey(fieldKey) && nextValue) {
      const enabled = await enablePushForBrowser();
      if (!enabled) return;
    }

    const nextValues = { ...valuesRef.current, [fieldKey]: nextValue };
    setValues(nextValues);
    saveValues(nextValues);
  }

  async function handleSendTestPush() {
    if (!sendTestPushAction) return;

    setIsSendingTestPush(true);

    try {
      const result = await sendTestPushAction();

      if (result.error) {
        toast.error(result.error);
        return;
      }

      if (result.success) {
        toast.success(result.success);
      }
    } catch {
      toast.error("We couldn't send the test notification right now.");
    } finally {
      setIsSendingTestPush(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-10">
      <GeneralSettingsSection
        title="In-app notifications"
        description="Shown in the notification bell on your dashboard."
      >
        <div className="flex flex-col gap-5">
          {inAppToggles.map((toggle) => (
            <NotificationToggleRow
              key={toggle.fieldKey}
              toggle={toggle}
              checked={values[toggle.fieldKey]}
              onToggle={handleToggle}
            />
          ))}
        </div>
      </GeneralSettingsSection>

      <GeneralSettingsSection
        title="Push notifications"
        description="Sent to browsers where you've enabled push notifications."
      >
        <div className="flex flex-col gap-5">
          <PushBrowserStatus
            busy={isEnablingBrowserPush}
            isSendingTest={isSendingTestPush}
            selectedPushCount={selectedPushCount}
            setupState={pushSetupState}
            onEnable={() => { void enablePushForBrowser(); }}
            onSendTest={() => { void handleSendTestPush(); }}
          />
          {pushToggles.map((toggle) => (
            <NotificationToggleRow
              key={toggle.fieldKey}
              toggle={toggle}
              checked={values[toggle.fieldKey]}
              onToggle={handleToggle}
            />
          ))}
        </div>
      </GeneralSettingsSection>
    </div>
  );
}
