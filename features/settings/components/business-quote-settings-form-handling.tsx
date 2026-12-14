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

/** Inquiry-handling automations: acknowledgment email, AI draft, auto-archive. */
export function BusinessQuoteSettingsHandlingSection({
  isPending,
  fieldErrors,
  sendInquiryAckEmail,
  setSendInquiryAckEmail,
  autoDraftQuoteOnQualify,
  setAutoDraftQuoteOnQualify,
  autoArchiveStaleInquiries,
  setAutoArchiveStaleInquiries,
  autoArchiveStaleInquiryDays,
  setAutoArchiveStaleInquiryDays,
}: {
  isPending: boolean;
  fieldErrors: BusinessQuoteSettingsActionState["fieldErrors"];
  sendInquiryAckEmail: boolean;
  setSendInquiryAckEmail: Dispatch<SetStateAction<boolean>>;
  autoDraftQuoteOnQualify: boolean;
  setAutoDraftQuoteOnQualify: Dispatch<SetStateAction<boolean>>;
  autoArchiveStaleInquiries: boolean;
  setAutoArchiveStaleInquiries: Dispatch<SetStateAction<boolean>>;
  autoArchiveStaleInquiryDays: string;
  setAutoArchiveStaleInquiryDays: Dispatch<SetStateAction<string>>;
}) {
  return (
        <GeneralSettingsSection
          title="Inquiry handling"
          description="Automations that run as new inquiries arrive."
        >
          <div className="flex flex-col gap-5">
            <Field>
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <FieldLabel htmlFor="quote-settings-ack-email">
                    Inquiry acknowledgment email
                  </FieldLabel>
                  <FieldDescription>
                    Send customers a confirmation email when they submit an
                    inquiry.
                  </FieldDescription>
                </div>
                <Switch
                  checked={sendInquiryAckEmail}
                  disabled={isPending}
                  id="quote-settings-ack-email"
                  onCheckedChange={setSendInquiryAckEmail}
                />
              </div>
              <input
                name="sendInquiryAckEmail"
                type="hidden"
                value={sendInquiryAckEmail ? "true" : "false"}
              />
            </Field>

            <Field>
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <FieldLabel htmlFor="quote-settings-ai-draft">
                    AI draft quote on qualified inquiries
                  </FieldLabel>
                  <FieldDescription>
                    Generate a draft quote automatically when an inquiry is
                    qualified. Subject to the plan&rsquo;s AI usage limits.
                  </FieldDescription>
                </div>
                <Switch
                  checked={autoDraftQuoteOnQualify}
                  disabled={isPending}
                  id="quote-settings-ai-draft"
                  onCheckedChange={setAutoDraftQuoteOnQualify}
                />
              </div>
              <input
                name="autoDraftQuoteOnQualify"
                type="hidden"
                value={autoDraftQuoteOnQualify ? "true" : "false"}
              />
            </Field>

            <Field>
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <FieldLabel htmlFor="quote-settings-auto-archive">
                    Auto-archive stale inquiries
                  </FieldLabel>
                  <FieldDescription>
                    Archive open inquiries with no activity after the idle
                    window below.
                  </FieldDescription>
                </div>
                <Switch
                  checked={autoArchiveStaleInquiries}
                  disabled={isPending}
                  id="quote-settings-auto-archive"
                  onCheckedChange={setAutoArchiveStaleInquiries}
                />
              </div>
              <input
                name="autoArchiveStaleInquiries"
                type="hidden"
                value={autoArchiveStaleInquiries ? "true" : "false"}
              />
            </Field>

            <Field
              data-invalid={
                Boolean(fieldErrors?.autoArchiveStaleInquiryDays) ||
                undefined
              }
            >
              <FieldLabel htmlFor="quote-settings-auto-archive-days">
                Stale inquiry idle window
              </FieldLabel>
              <FieldContent>
                <div className="flex items-center gap-3">
                  <Input
                    className="w-24"
                    disabled={isPending || !autoArchiveStaleInquiries}
                    id="quote-settings-auto-archive-days"
                    inputMode="numeric"
                    max="365"
                    min="1"
                    name="autoArchiveStaleInquiryDays"
                    onChange={(event) =>
                      setAutoArchiveStaleInquiryDays(event.currentTarget.value)
                    }
                    required
                    step="1"
                    type="number"
                    value={autoArchiveStaleInquiryDays}
                  />
                  <span className="text-sm text-muted-foreground">days</span>
                </div>
                <FieldDescription>
                  Inquiries are archived when they receive no activity for this
                  many days (1&ndash;365).
                </FieldDescription>
                <FieldError
                  errors={
                    fieldErrors?.autoArchiveStaleInquiryDays?.[0]
                      ? [
                          {
                            message:
                              fieldErrors.autoArchiveStaleInquiryDays[0],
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
