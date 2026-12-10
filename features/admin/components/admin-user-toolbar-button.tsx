"use client";

import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type ToolbarButtonProps = {
  disabled: boolean;
  disabledReason?: string;
  icon: LucideIcon;
  isPending?: boolean;
  label: string;
  onClick: () => void;
  selfBlocked: boolean;
  variant: React.ComponentProps<typeof Button>["variant"];
};

/**
 * Toolbar button that handles the self-target lockout with an
 * accessible tooltip. Self-blocked buttons render disabled but
 * discoverable — visible but inoperative keeps the surface
 * discoverable.
 */
export function ToolbarButton({
  disabled,
  disabledReason,
  icon: Icon,
  isPending = false,
  label,
  onClick,
  selfBlocked,
  variant,
}: ToolbarButtonProps) {
  const selfReason = "You can't run this action on your own account.";
  const reason = selfBlocked ? selfReason : disabledReason;
  const isDisabled = disabled || selfBlocked;
  const showSpinner = isPending && !selfBlocked && !disabledReason;

  const button = (
    <Button
      disabled={isDisabled}
      onClick={onClick}
      type="button"
      variant={variant}
    >
      {showSpinner ? (
        <Spinner data-icon="inline-start" aria-hidden="true" />
      ) : (
        <Icon data-icon="inline-start" aria-hidden="true" />
      )}
      {label}
    </Button>
  );

  if (!reason) {
    return button;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* Wrap in a span so the tooltip still fires while the button
            is disabled — disabled buttons don't emit pointer events. */}
        <span className="inline-flex">{button}</span>
      </TooltipTrigger>
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  );
}
