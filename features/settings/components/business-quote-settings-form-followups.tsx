"use client";

import type { Dispatch, SetStateAction } from "react";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { GeneralSettingsSection } from "@/features/settings/components/business-settings-form/section";
import type { BusinessQuoteSettingsActionState } from "@/features/settings/types";

/** Quote follow-up automations: viewed-quote follow-up delay. */
export function BusinessQuoteSettingsFollowUpsSection({
  isPending,
  fieldErrors,
  autoFollowUpOnQuoteViewed,
  setAutoFollowUpOnQuoteViewed,
  quoteViewedFollowUpDelayDays,
  setQuoteViewedFollowUpDelayDays,
}: {
  isPending: boolean;
  fieldErrors: BusinessQuoteSettingsActionState["fieldErrors"];
  autoFollowUpOnQuoteViewed: boolean;
  setAutoFollowUpOnQuoteViewed: Dispatch<SetStateAction<boolean>>;
  quoteViewedFollowUpDelayDays: string;
  setQuoteViewedFollowUpDelayDays: Dispatch<SetStateAction<string>>;
}) {
  return (
        <GeneralSettingsSection
          title="Quote follow-ups"
          description="Automations that run after a quote is sent."
        >
          <div className="flex flex-col gap-5">
            <Field>
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <FieldLabel htmlFor="quote-settings-viewed-follow-up">
                    Follow up on viewed quotes
                  </FieldLabel>
                  <FieldDescription>
                    Create a follow-up task when a customer views a quote but
                    hasn&rsquo;t responded after the delay below.
                  </FieldDescription>
                </div>
                <Switch
                  checked={autoFollowUpOnQuoteViewed}
                  disabled={isPending}
                  id="quote-settings-viewed-follow-up"
                  onCheckedChange={setAutoFollowUpOnQuoteViewed}
                />
              </div>
              <input
                name="autoFollowUpOnQuoteViewed"
                type="hidden"
                value={autoFollowUpOnQuoteViewed ? "true" : "false"}
              />
            </Field>

            <Field
              data-invalid={
                Boolean(fieldErrors?.quoteViewedFollowUpDelayDays) ||
                undefined
              }
            >
              <FieldLabel htmlFor="quote-settings-viewed-follow-up-days">
                Follow-up delay after view
              </FieldLabel>
              <FieldContent>
                <div className="flex items-center gap-3">
                  <Input
                    className="w-24"
                    disabled={isPending || !autoFollowUpOnQuoteViewed}
                    id="quote-settings-viewed-follow-up-days"
                    inputMode="numeric"
                    max="90"
                    min="1"
                    name="quoteViewedFollowUpDelayDays"
                    onChange={(event) =>
                      setQuoteViewedFollowUpDelayDays(event.currentTarget.value)
                    }
                    required
                    step="1"
                    type="number"
                    value={quoteViewedFollowUpDelayDays}
                  />
                  <span className="text-sm text-muted-foreground">days</span>
                </div>
                <FieldDescription>
                  How long to wait after a quote is viewed before creating the
                  follow-up task (1&ndash;90).
                </FieldDescription>
                <FieldError
                  errors={
                    fieldErrors?.quoteViewedFollowUpDelayDays?.[0]
                      ? [
                          {
                            message:
                              fieldErrors.quoteViewedFollowUpDelayDays[0],
                          },
                        ]
                      : undefined
                  }
                />
              </FieldContent>
            </Field>
          </div>
        </GeneralSettingsSection>
  );
}
