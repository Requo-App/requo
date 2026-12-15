"use client";

import { useCallback, useEffect, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

export type TourModalStep = {
  title: string;
  description: string;
  preview: React.ReactNode;
};

type TourModalProps = {
  show: boolean;
  steps: TourModalStep[];
  onComplete: () => Promise<void>;
  /** localStorage key for client-side dismissal. */
  storageKey?: string;
  /** When true, never auto-open (server says tour already completed). */
  completed?: boolean;
  /** Bump to force-open for dev preview (ignores localStorage once). */
  replayToken?: number;
};

export function TourModal({
  show,
  steps,
  onComplete,
  storageKey,
  completed = false,
  replayToken = 0,
}: TourModalProps) {
  const [open, setOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!show || completed) {
      return;
    }

    // Skip on mobile viewports
    const mq = window.matchMedia("(min-width: 768px)");
    if (!mq.matches) {
      return;
    }

    const isReplay = replayToken > 0;

    if (!isReplay && storageKey) {
      try {
        if (localStorage.getItem(storageKey)) {
          return;
        }
      } catch {
        // localStorage unavailable — show tour anyway
      }
    }

    const timer = window.setTimeout(() => {
      setCurrentStep(0);
      setOpen(true);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [show, completed, storageKey, replayToken]);

  const completeTour = useCallback(() => {
    setOpen(false);
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, new Date().toISOString());
      } catch {
        // localStorage unavailable
      }
    }
    startTransition(async () => {
      try {
        await onComplete();
      } catch {
        // Silently fail — tour still dismissed locally
      }
    });
  }, [onComplete, storageKey]);

  const handleNext = useCallback(() => {
    if (currentStep < steps.length - 1) {
      setCurrentStep((s) => s + 1);
    } else {
      completeTour();
    }
  }, [currentStep, completeTour, steps.length]);

  const step = steps[currentStep];
  if (!step) return null;

  const isLast = currentStep === steps.length - 1;

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) completeTour();
      }}
    >
      <DialogContent
        className="sm:max-w-lg"
        showCloseButton={false}
      >
        <DialogHeader>
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <p className="meta-label">
                Step {currentStep + 1} of {steps.length}
              </p>
              <DialogTitle>{step.title}</DialogTitle>
            </div>
          </div>
          <DialogDescription>{step.description}</DialogDescription>
        </DialogHeader>

        {/* Preview area */}
        <div className="my-2 overflow-hidden rounded-xl border border-border/60 bg-muted/30">
          <div className="p-4">
            {step.preview}
          </div>
        </div>

        {/* Progress dots */}
        <div className="flex items-center justify-center gap-1.5 py-1">
          {steps.map((_, i) => (
            <button
              aria-label={`Go to step ${i + 1}`}
              className={cn(
                "[transition:background-color_var(--motion-duration-fast)_var(--motion-ease-standard),scale_var(--motion-duration-fast)_var(--motion-ease-spring)] size-2 rounded-full",
                i === currentStep
                  ? "scale-125 bg-primary"
                  : i < currentStep
                    ? "bg-primary/40"
                    : "bg-border",
              )}
              key={i}
              onClick={() => setCurrentStep(i)}
              type="button"
            />
          ))}
        </div>

        <DialogFooter className="flex-row items-center justify-between gap-3 sm:justify-between">
          <Button
            disabled={isPending}
            onClick={completeTour}
            size="sm"
            type="button"
            variant="ghost"
          >
            Skip tour
          </Button>
          <Button
            disabled={isPending}
            onClick={handleNext}
            size="sm"
            type="button"
          >
            {isLast ? "Get started" : "Next"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { AiDraftingPreview, AssistantPreview } from "./tour-previews-ai";
export { AnalyticsPreview, MembersPreview, QuoteLibraryPreview, ServicesPreview } from "./tour-previews-admin";
export {
  FollowUpsPreview,
  HomeOverviewPreview,
  InquiriesPreview,
  QuotesPreview,
} from "./tour-previews-core";
