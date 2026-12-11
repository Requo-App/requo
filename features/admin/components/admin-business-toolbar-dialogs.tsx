"use client";

import type { Dispatch, SetStateAction } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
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
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { planMeta, type PlanTier } from "@/lib/plans/plans";

import {
  OVERRIDABLE_PLANS,
  type InputModal,
  type PendingConfirm,
} from "./admin-business-toolbar-types";

/** Plan-change and cancel-subscription input dialogs (pre-confirmation). */
export function AdminBusinessInputDialogs({
  inputModal,
  businessName,
  plan,
  onPlanChange,
  planReason,
  onPlanReasonChange,
  cancelReason,
  onCancelReasonChange,
  onClose,
  askConfirm,
}: {
  inputModal: InputModal;
  businessName: string;
  plan: Exclude<PlanTier, "free">;
  onPlanChange: Dispatch<SetStateAction<Exclude<PlanTier, "free">>>;
  planReason: string;
  onPlanReasonChange: Dispatch<SetStateAction<string>>;
  cancelReason: string;
  onCancelReasonChange: Dispatch<SetStateAction<string>>;
  onClose: () => void;
  askConfirm: (next: PendingConfirm) => void;
}) {
  return (
      <Dialog
        onOpenChange={(open) => {
          if (!open) {
            onClose();
          }
        }}
        open={inputModal !== null}
      >
        <DialogContent className="sm:max-w-md">
          {inputModal === "plan" ? (
            <>
              <DialogHeader>
                <DialogTitle>Change plan</DialogTitle>
                <DialogDescription>
                  Set {businessName} to a paid plan. Takes effect
                  immediately.
                </DialogDescription>
              </DialogHeader>
              <DialogBody>
                <FieldGroup>
                  <Field>
                    <FieldLabel>Plan</FieldLabel>
                    <FieldContent>
                      <RadioGroup
                        className="flex flex-col gap-2"
                        onValueChange={(value) => onPlanChange(value as Exclude<PlanTier, "free">)}
                        value={plan}
                      >
                        {OVERRIDABLE_PLANS.map((option) => (
                          <div
                            className="flex items-center gap-2.5"
                            key={option}
                          >
                            <RadioGroupItem id={`plan-${option}`} value={option} />
                            <Label htmlFor={`plan-${option}`}>
                              {planMeta[option].label}
                            </Label>
                          </div>
                        ))}
                      </RadioGroup>
                    </FieldContent>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="business-plan-reason">
                      Reason{" "}
                      <span className="font-normal text-muted-foreground">
                        (optional)
                      </span>
                    </FieldLabel>
                    <FieldContent>
                      <Textarea
                        id="business-plan-reason"
                        onChange={(event) => onPlanReasonChange(event.target.value)}
                        placeholder="Why is support changing this plan?"
                        rows={2}
                        value={planReason}
                      />
                    </FieldContent>
                  </Field>
                </FieldGroup>
              </DialogBody>
              <DialogFooter>
                <Button
                  onClick={() => onClose()}
                  type="button"
                  variant="ghost"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() =>
                    askConfirm({
                      kind: "plan",
                      label: `Change plan to ${planMeta[plan].label}`,
                      description: `${businessName} moves to ${planMeta[plan].label} immediately.`,
                      confirmLabel: "Change plan",
                      plan,
                      reason: planReason.trim() || undefined,
                    })
                  }
                  type="button"
                >
                  Continue
                </Button>
              </DialogFooter>
            </>
          ) : null}

          {inputModal === "cancel" ? (
            <>
              <DialogHeader>
                <DialogTitle>Cancel subscription</DialogTitle>
                <DialogDescription>
                  {businessName} keeps paid access until the end of the
                  billing period, then falls back to free.
                </DialogDescription>
              </DialogHeader>
              <DialogBody>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="business-cancel-reason">
                      Reason{" "}
                      <span className="font-normal text-muted-foreground">
                        (optional)
                      </span>
                    </FieldLabel>
                    <FieldContent>
                      <Textarea
                        id="business-cancel-reason"
                        onChange={(event) => onCancelReasonChange(event.target.value)}
                        placeholder="Why is support canceling this subscription?"
                        rows={2}
                        value={cancelReason}
                      />
                      <FieldDescription>
                        Recorded on the audit row.
                      </FieldDescription>
                    </FieldContent>
                  </Field>
                </FieldGroup>
              </DialogBody>
              <DialogFooter>
                <Button
                  onClick={() => onClose()}
                  type="button"
                  variant="ghost"
                >
                  Keep subscription
                </Button>
                <Button
                  onClick={() =>
                    askConfirm({
                      kind: "cancel",
                      label: "Cancel subscription",
                      description: `${businessName} keeps paid access until the period ends.`,
                      confirmLabel: "Cancel subscription",
                      reason: cancelReason.trim() || undefined,
                    })
                  }
                  type="button"
                  variant="destructive"
                >
                  Continue
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
  );
}
