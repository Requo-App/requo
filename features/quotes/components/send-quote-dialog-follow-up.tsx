"use client";

/** Post-send follow-up prompt shown in the sent confirmation step. */

import { useEffect, useState } from "react";
import {
  BellRing,
  Copy,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Spinner } from "@/components/ui/spinner";
import type {
  QuoteSendChannel,
} from "@/features/quotes/types";
import {
  type FollowUpCreateActionState,
} from "@/features/follow-ups/types";
import {
  getDefaultFollowUpChannel,
  getQuickFollowUpDueDate,
} from "@/features/follow-ups/utils";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";
import type { QuoteSummaryForSend } from "./send-quote-dialog-types";
export function QuoteFollowUpPrompt({
  action,
  onCopyFollowUp,
  quote,
  selectedChannel,
}: {
  action: (
    state: FollowUpCreateActionState,
    formData: FormData,
  ) => Promise<FollowUpCreateActionState>;
  onCopyFollowUp: () => void;
  quote: QuoteSummaryForSend;
  selectedChannel: QuoteSendChannel;
}) {
  const { scheduleRefresh } = useDeferredRefresh();
  const [customOpen, setCustomOpen] = useState(false);
  const [customDueDate, setCustomDueDate] = useState(
    getQuickFollowUpDueDate("3d"),
  );
  const [dismissed, setDismissed] = useState(false);
  const [state, formAction, isPending] = useActionStateWithSonner(
    action,
    {} as FollowUpCreateActionState,
  );
  const followUpChannel = getDefaultFollowUpChannel(selectedChannel);
  const followUpTitle = `Follow up on quote ${quote.quoteNumber}`;
  const followUpReason = quote.publicViewedAt
    ? "Follow up because the customer viewed this quote but has not responded."
    : "Follow up with the customer about this quote if they have not responded.";

  useEffect(() => {
    if (state.success) {
      scheduleRefresh();
    }
  }, [scheduleRefresh, state.success]);

  if (state.success) {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-border/60 px-4 py-3.5">
        <BellRing className="mt-0.5 size-4 shrink-0 text-primary-ink" aria-hidden="true" />
        <div>
          <p className="text-sm font-medium text-foreground">
            Follow-up reminder set
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            It will appear in your follow-ups list.
          </p>
        </div>
      </div>
    );
  }

  if (dismissed) {
    return null;
  }

  const hiddenFieldValues = { title: followUpTitle, reason: followUpReason, channel: followUpChannel };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-foreground">
          Set a follow-up reminder?
        </p>
        <Button
          onClick={() => setDismissed(true)}
          size="xs"
          type="button"
          variant="ghost"
        >
          Skip
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          ["tomorrow", "Tomorrow"],
          ["3d", "3 days"],
          ["7d", "7 days"],
        ].map(([value, label]) => (
          <form action={formAction} key={value}>
            <input name="title" type="hidden" value={hiddenFieldValues.title} />
            <input name="reason" type="hidden" value={hiddenFieldValues.reason} />
            <input name="channel" type="hidden" value={hiddenFieldValues.channel} />
            <input name="dueDate" type="hidden" value={getQuickFollowUpDueDate(value as "tomorrow" | "3d" | "7d")} />
            <Button disabled={isPending} size="sm" type="submit" variant="outline">
              {label}
            </Button>
          </form>
        ))}
        <Button
          onClick={() => setCustomOpen((v) => !v)}
          size="sm"
          type="button"
          variant="outline"
        >
          Custom
        </Button>
      </div>

      {customOpen ? (
        <form action={formAction} className="flex items-end gap-2 rounded-lg border border-border/60 p-3">
          <input name="title" type="hidden" value={hiddenFieldValues.title} />
          <input name="reason" type="hidden" value={hiddenFieldValues.reason} />
          <input name="channel" type="hidden" value={hiddenFieldValues.channel} />
          <input name="dueDate" type="hidden" value={customDueDate} />
          <div className="min-w-0 flex-1">
            <label className="meta-label mb-1.5" htmlFor="quote-follow-up-custom-date">
              Due date
            </label>
            <DatePicker
              id="quote-follow-up-custom-date"
              name="dueDate"
              onChange={setCustomDueDate}
              required
              value={customDueDate}
            />
          </div>
          <Button disabled={isPending} size="sm" type="submit">
            {isPending ? (
              <Spinner data-icon="inline-start" aria-hidden="true" />
            ) : (
              <BellRing data-icon="inline-start" />
            )}
            Set
          </Button>
        </form>
      ) : null}

      <Button
        className="w-fit"
        onClick={onCopyFollowUp}
        size="xs"
        type="button"
        variant="ghost"
      >
        <Copy data-icon="inline-start" className="size-3" />
        Copy follow-up message
      </Button>
    </div>
  );
}

