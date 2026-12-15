"use client";

/** Contact-handle input with the social/email URL prefix adornment. */

import {
  type InputHTMLAttributes,
} from "react";

import { cn } from "@/lib/utils";

export function PrefixedContactHandleInput({
  ariaInvalid,
  disabled,
  id,
  inputMode,
  maxLength,
  name,
  onBlur,
  onChange,
  onPaste,
  placeholder,
  prefix,
  required,
  value,
}: {
  ariaInvalid: boolean;
  disabled: boolean;
  id: string;
  inputMode: InputHTMLAttributes<HTMLInputElement>["inputMode"];
  maxLength: number;
  name: string;
  onBlur: () => void;
  onChange: (value: string) => void;
  onPaste: (value: string) => void;
  placeholder: string;
  prefix: string;
  required: boolean;
  value: string;
}) {
  return (
    <div
      className={cn(
        "control-surface flex h-10 w-full min-w-0 overflow-hidden rounded-lg border transition-[border-color,background-color,box-shadow] focus-within:border-ring/60 focus-within:bg-[var(--control-bg-hover)] focus-within:ring-2 focus-within:ring-ring/40",
        ariaInvalid && "border-destructive ring-2 ring-destructive/10",
        disabled && "pointer-events-none bg-muted/70 opacity-50 shadow-none",
      )}
    >
      <span className="flex shrink-0 items-center border-r border-border/70 px-3 text-sm text-muted-foreground">
        {prefix}
      </span>
      <input
        aria-invalid={ariaInvalid || undefined}
        className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base outline-none placeholder:text-muted-foreground/90 md:text-sm"
        disabled={disabled}
        id={id}
        inputMode={inputMode}
        maxLength={maxLength}
        name={name}
        onBlur={onBlur}
        onChange={(event) => onChange(event.currentTarget.value)}
        onPaste={(event) => {
          const pastedText = event.clipboardData.getData("text");

          if (!pastedText) {
            return;
          }

          event.preventDefault();
          onPaste(pastedText);
        }}
        placeholder={placeholder}
        required={required}
        type="text"
        value={value}
      />
    </div>
  );
}

