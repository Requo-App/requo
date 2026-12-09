"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";

import { toast } from "@/components/shared/notify";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  SelectContent,
  SelectItem,
  SelectRoot,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  contactSupport,
  type ContactSupportState,
} from "@/features/support/actions/contact-support";
import {
  contactSupportTopics,
  type ContactSupportTopic,
} from "@/features/support/topics";

const initialState: ContactSupportState = {};

/**
 * Reusable support request form. Used on the public help page and inside the
 * authenticated Settings > Help & Support page. Sign-in context is derived by
 * the server action; the form never submits a business id or membership claim.
 */
export function ContactSupportForm() {
  const [state, formAction, isPending] = useActionState(
    contactSupport,
    initialState,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const idPrefix = useId();
  const [topic, setTopic] = useState<ContactSupportTopic>("billing");

  useEffect(() => {
    if (state.success) {
      toast.success("Message sent. We will get back to you soon.");
    } else if (state.error && !state.fieldErrors) {
      toast.error(state.error);
    }
  }, [state]);

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  const nameId = `${idPrefix}-support-name`;
  const emailId = `${idPrefix}-support-email`;
  const topicId = `${idPrefix}-support-topic`;
  const messageId = `${idPrefix}-support-message`;

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-4">
      {state.success ? (
        <p
          className="soft-panel flex items-center gap-2 text-sm text-foreground"
          role="status"
        >
          <CheckCircle2 className="size-4 shrink-0 text-primary" />
          Message sent. We will reply to the email address you provided.
        </p>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={nameId}>
          Name <span className="text-destructive-ink">*</span>
        </Label>
        <Input
          id={nameId}
          name="name"
          placeholder="Your name"
          required
          maxLength={100}
          aria-invalid={Boolean(state.fieldErrors?.name)}
        />
        {state.fieldErrors?.name?.[0] ? (
          <p className="text-xs text-destructive-ink">
            {state.fieldErrors.name[0]}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={emailId}>
          Email <span className="text-destructive-ink">*</span>
        </Label>
        <Input
          id={emailId}
          name="email"
          type="email"
          placeholder="you@company.com"
          required
          aria-invalid={Boolean(state.fieldErrors?.email)}
        />
        {state.fieldErrors?.email?.[0] ? (
          <p className="text-xs text-destructive-ink">
            {state.fieldErrors.email[0]}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={topicId}>What do you need help with?</Label>
        <input type="hidden" name="topic" value={topic} />
        <SelectRoot
          value={topic}
          onValueChange={(value) => setTopic(value as ContactSupportTopic)}
        >
          <SelectTrigger id={topicId} aria-label="Support topic" className="w-full">
            <SelectValue placeholder="Choose a topic" />
          </SelectTrigger>
          <SelectContent>
            {contactSupportTopics.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </SelectRoot>
        {state.fieldErrors?.topic?.[0] ? (
          <p className="text-xs text-destructive-ink">
            {state.fieldErrors.topic[0]}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={messageId}>
          Message <span className="text-destructive-ink">*</span>
        </Label>
        <Textarea
          id={messageId}
          name="message"
          placeholder="Tell us what happened, what you expected, and any error text you saw. Do not include passwords or one-time codes."
          rows={5}
          maxLength={4000}
          required
          aria-invalid={Boolean(state.fieldErrors?.message)}
        />
        {state.fieldErrors?.message?.[0] ? (
          <p className="text-xs text-destructive-ink">
            {state.fieldErrors.message[0]}
          </p>
        ) : null}
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <>
              <Spinner className="size-4" />
              Sending…
            </>
          ) : (
            "Send message"
          )}
        </Button>
      </div>
    </form>
  );
}
