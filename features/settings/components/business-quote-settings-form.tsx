"use client";

import { useEffect, useState } from "react";

import {
  FloatingFormActions,
  useFloatingUnsavedChanges,
} from "@/components/shared/floating-form-actions";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";
import type {
  BusinessQuoteSettingsActionState,
  BusinessSettingsView,
} from "@/features/settings/types";
import { BusinessQuoteSettingsDefaultsSection } from "./business-quote-settings-form-defaults";
import { BusinessQuoteSettingsHandlingSection } from "./business-quote-settings-form-handling";
import { BusinessQuoteSettingsFollowUpsSection } from "./business-quote-settings-form-followups";

type BusinessQuoteSettingsFormProps = {
  action: (
    state: BusinessQuoteSettingsActionState,
    formData: FormData,
  ) => Promise<BusinessQuoteSettingsActionState>;
  settings: BusinessSettingsView;
};

const initialState: BusinessQuoteSettingsActionState = {};

export function BusinessQuoteSettingsForm({
  action,
  settings,
}: BusinessQuoteSettingsFormProps) {
  const { scheduleRefresh } = useDeferredRefresh();
  const [state, formAction, isPending] = useActionStateWithSonner(
    action,
    initialState,
  );
  const [defaultQuoteValidityDays, setDefaultQuoteValidityDays] = useState(
    String(settings.defaultQuoteValidityDays),
  );
  const [defaultQuoteNotes, setDefaultQuoteNotes] = useState(
    settings.defaultQuoteNotes ?? "",
  );
  const [defaultQuoteTerms, setDefaultQuoteTerms] = useState(
    settings.defaultQuoteTerms ?? "",
  );
  const [sendInquiryAckEmail, setSendInquiryAckEmail] = useState(
    settings.sendInquiryAckEmail,
  );
  const [autoDraftQuoteOnQualify, setAutoDraftQuoteOnQualify] = useState(
    settings.autoDraftQuoteOnQualify,
  );
  const [autoArchiveStaleInquiries, setAutoArchiveStaleInquiries] = useState(
    settings.autoArchiveStaleInquiries,
  );
  const [autoArchiveStaleInquiryDays, setAutoArchiveStaleInquiryDays] =
    useState(String(settings.autoArchiveStaleInquiryDays));
  const [autoFollowUpOnQuoteViewed, setAutoFollowUpOnQuoteViewed] = useState(
    settings.autoFollowUpOnQuoteViewed,
  );
  const [quoteViewedFollowUpDelayDays, setQuoteViewedFollowUpDelayDays] =
    useState(String(settings.quoteViewedFollowUpDelayDays));
  const hasUnsavedChanges =
    defaultQuoteValidityDays !== String(settings.defaultQuoteValidityDays) ||
    defaultQuoteNotes !== (settings.defaultQuoteNotes ?? "") ||
    defaultQuoteTerms !== (settings.defaultQuoteTerms ?? "") ||
    sendInquiryAckEmail !== settings.sendInquiryAckEmail ||
    autoDraftQuoteOnQualify !== settings.autoDraftQuoteOnQualify ||
    autoArchiveStaleInquiries !== settings.autoArchiveStaleInquiries ||
    autoArchiveStaleInquiryDays !==
      String(settings.autoArchiveStaleInquiryDays) ||
    autoFollowUpOnQuoteViewed !== settings.autoFollowUpOnQuoteViewed ||
    quoteViewedFollowUpDelayDays !==
      String(settings.quoteViewedFollowUpDelayDays);
  const { shouldRenderFloatingActions, floatingActionsState } =
    useFloatingUnsavedChanges(hasUnsavedChanges);

  useEffect(() => {
    if (!state.success) {
      return;
    }

    scheduleRefresh();
  }, [scheduleRefresh, state.success]);

  function handleCancelChanges() {
    setDefaultQuoteValidityDays(String(settings.defaultQuoteValidityDays));
    setDefaultQuoteNotes(settings.defaultQuoteNotes ?? "");
    setDefaultQuoteTerms(settings.defaultQuoteTerms ?? "");
    setSendInquiryAckEmail(settings.sendInquiryAckEmail);
    setAutoDraftQuoteOnQualify(settings.autoDraftQuoteOnQualify);
    setAutoArchiveStaleInquiries(settings.autoArchiveStaleInquiries);
    setAutoArchiveStaleInquiryDays(String(settings.autoArchiveStaleInquiryDays));
    setAutoFollowUpOnQuoteViewed(settings.autoFollowUpOnQuoteViewed);
    setQuoteViewedFollowUpDelayDays(
      String(settings.quoteViewedFollowUpDelayDays),
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-10">
      <form action={formAction} className="flex flex-col gap-10">
        <BusinessQuoteSettingsDefaultsSection
          defaultQuoteNotes={defaultQuoteNotes}
          defaultQuoteTerms={defaultQuoteTerms}
          defaultQuoteValidityDays={defaultQuoteValidityDays}
          fieldErrors={state.fieldErrors}
          isPending={isPending}
          setDefaultQuoteNotes={setDefaultQuoteNotes}
          setDefaultQuoteTerms={setDefaultQuoteTerms}
          setDefaultQuoteValidityDays={setDefaultQuoteValidityDays}
        />

        <BusinessQuoteSettingsHandlingSection
          autoArchiveStaleInquiries={autoArchiveStaleInquiries}
          autoArchiveStaleInquiryDays={autoArchiveStaleInquiryDays}
          autoDraftQuoteOnQualify={autoDraftQuoteOnQualify}
          fieldErrors={state.fieldErrors}
          isPending={isPending}
          sendInquiryAckEmail={sendInquiryAckEmail}
          setAutoArchiveStaleInquiries={setAutoArchiveStaleInquiries}
          setAutoArchiveStaleInquiryDays={setAutoArchiveStaleInquiryDays}
          setAutoDraftQuoteOnQualify={setAutoDraftQuoteOnQualify}
          setSendInquiryAckEmail={setSendInquiryAckEmail}
        />

        <BusinessQuoteSettingsFollowUpsSection
          autoFollowUpOnQuoteViewed={autoFollowUpOnQuoteViewed}
          fieldErrors={state.fieldErrors}
          isPending={isPending}
          quoteViewedFollowUpDelayDays={quoteViewedFollowUpDelayDays}
          setAutoFollowUpOnQuoteViewed={setAutoFollowUpOnQuoteViewed}
          setQuoteViewedFollowUpDelayDays={setQuoteViewedFollowUpDelayDays}
        />

        <FloatingFormActions
          disableSubmit={!hasUnsavedChanges}
          isPending={isPending}
          message="You have unsaved quote settings."
          onCancel={handleCancelChanges}
          state={floatingActionsState}
          submitLabel="Save settings"
          submitPendingLabel="Saving..."
          visible={shouldRenderFloatingActions}
        />
      </form>
    </div>
  );
}
