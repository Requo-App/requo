"use client";

import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";

import type {
  NotificationFieldKey,
  NotificationToggleConfig,
} from "./business-notification-settings-form-config";

/* ── Toggle Row ───────────────────────────────────────────────────────────── */

export function NotificationToggleRow({
  toggle,
  checked,
  onToggle,
}: {
  toggle: NotificationToggleConfig;
  checked: boolean;
  onToggle: (key: NotificationFieldKey, value: boolean) => void | Promise<void>;
}) {
  const switchId = `notification-${toggle.fieldKey}`;

  return (
    <Field>
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <FieldLabel htmlFor={switchId}>{toggle.label}</FieldLabel>
          <FieldDescription>{toggle.description}</FieldDescription>
        </div>
        <Switch
          id={switchId}
          checked={checked}
          onCheckedChange={(next) => onToggle(toggle.fieldKey, next)}
          aria-label={`${toggle.label} ${toggle.channel === "push" ? "push" : "in-app"}`}
        />
      </div>
    </Field>
  );
}
