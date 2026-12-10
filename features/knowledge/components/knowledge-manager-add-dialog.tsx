"use client";

/** Add knowledge entry dialog. */

import { useState } from "react";
import {
  BookOpen,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Combobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";
import type {
  KnowledgeEntryActionState,
} from "@/features/knowledge/actions-shared";
import type {
  KnowledgeCategory,
} from "@/features/knowledge/types";
import {
  knowledgeCategoryLabels,
} from "@/features/knowledge/types";

import type { KnowledgeEntryFormAction } from "./knowledge-manager-shared";
/*  Add Entry Dialog                                                          */
/* -------------------------------------------------------------------------- */

export function AddKnowledgeEntryDialog({
  open,
  onOpenChange,
  onChanged,
  createAction,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after a mutation so the tab reloads its data. */
  onChanged: () => void;
  createAction: KnowledgeEntryFormAction;
}) {
  const { scheduleRefresh } = useDeferredRefresh();
  const [category, setCategory] =
    useState<KnowledgeCategory>("business_rules");
  const [state, formAction, isPending] = useActionStateWithSonner(
    async (prevState: KnowledgeEntryActionState, formData: FormData) => {
      const result = await createAction(prevState, formData);
      if (result.success) {
        onOpenChange(false);
        scheduleRefresh();
        onChanged();
      }
      return result;
    },
    {},
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
              <BookOpen className="size-5 text-muted-foreground" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <DialogTitle>Add knowledge entry</DialogTitle>
              <DialogDescription>
                Write a fact, rule, or context note for AI to reference when
                drafting quotes and responses.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <form action={formAction}>
          <div className="flex flex-col gap-4 py-2">
            <Field>
              <FieldLabel>Title</FieldLabel>
              <FieldContent>
                <Input
                  autoFocus
                  maxLength={200}
                  name="title"
                  placeholder="e.g. Minimum project size or Deposit terms"
                />
              </FieldContent>
              {state.fieldErrors?.title ? (
                <FieldError>{state.fieldErrors.title[0]}</FieldError>
              ) : null}
            </Field>

            <Field>
              <FieldLabel htmlFor="add-category">Category</FieldLabel>
              <FieldDescription>
                Helps AI understand how to apply this information.
              </FieldDescription>
              <FieldContent>
                <input name="category" type="hidden" value={category} />
                <Combobox
                  aria-invalid={Boolean(state.fieldErrors?.category?.[0])}
                  id="add-category"
                  onValueChange={(value) =>
                    setCategory(value as KnowledgeCategory)
                  }
                  options={Object.entries(knowledgeCategoryLabels).map(
                    ([value, label]) => ({ value, label }),
                  )}
                  placeholder="Choose category"
                  value={category}
                />
              </FieldContent>
              {state.fieldErrors?.category ? (
                <FieldError>{state.fieldErrors.category[0]}</FieldError>
              ) : null}
            </Field>

            <Field>
              <FieldLabel>Content</FieldLabel>
              <FieldContent>
                <Textarea
                  maxLength={4000}
                  name="content"
                  placeholder="e.g. We don't take on jobs under $500. First-time clients require a 50% deposit before work commences."
                  rows={4}
                />
              </FieldContent>
              {state.fieldErrors?.content ? (
                <FieldError>{state.fieldErrors.content[0]}</FieldError>
              ) : null}
            </Field>

            {state.error ? (
              <p className="text-sm text-destructive-ink">{state.error}</p>
            ) : null}
          </div>

          <DialogFooter className="mt-2">
            <Button
              disabled={isPending}
              onClick={() => onOpenChange(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <Button disabled={isPending} type="submit">
              {isPending ? (
                <>
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                "Save"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
