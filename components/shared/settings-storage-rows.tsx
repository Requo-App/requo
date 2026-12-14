/** Stored-file row primitives: icons, sortable headers, row actions, animated rows. */
"use client";

import {
  useState,
  type ReactNode,
} from "react";
import {
  RiDeleteBin6Line,
  RiDownload2Line,
  RiEditLine,
  RiFileCopyLine,
  RiMore2Fill,
} from "@remixicon/react";
import { Focusable } from "react-aria-components";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { IconButton } from "@/components/shared/icon-button";
import {
  Dropdown,
  DropdownGroup,
  DropdownItem,
  DropdownPopover,
  DropdownTrigger,
} from "@/components/shared/dropdown";
import { Tooltip, TooltipTrigger } from "@/components/shared/tooltip";
import { ChevronSortDown } from "@/components/shared/chevrons";

import { FILE_ICONS, type FileKind } from "./settings-storage-data";
export function StoredFileIcon({ kind }: { kind: FileKind }) {
  const { light, dark } = FILE_ICONS[kind];

  if (dark) {
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element -- decorative registry-packaged SVG */}
        <img src={light} alt="" className="theme-asset-light size-6 shrink-0 object-contain" />
        {/* eslint-disable-next-line @next/next/no-img-element -- decorative registry-packaged SVG */}
        <img src={dark} alt="" className="theme-asset-dark size-6 shrink-0 object-contain" />
      </>
    );
  }

  // eslint-disable-next-line @next/next/no-img-element -- decorative registry-packaged SVG
  return <img src={light} alt="" className="size-6 shrink-0 object-contain" />;
}

/** mulberry32 — deterministic PRNG so the mock inventory is stable across
 *  renders/SSR (same recipe as the customers table). */

export type SortKey = "name" | "uploadedOn" | "bytes";
export type SortState = { key: SortKey; dir: "asc" | "desc" } | null;

export const PER_PAGE = 6;

const sortableHeaderLabelVariants = cva("whitespace-nowrap", {
  variants: {
    active: {
      true: "text-foreground",
      false: "text-muted-foreground",
    },
  },
  defaultVariants: {
    active: false,
  },
});

const sortableHeaderChevronVariants = cva(
  "size-6 [transition:rotate_var(--motion-duration-base)_var(--motion-ease-spring),color_var(--motion-duration-fast)_var(--motion-ease-standard)]",
  {
    variants: {
      active: {
        true: "text-foreground",
        false: "text-muted-foreground",
      },
      direction: {
        asc: "rotate-180",
        desc: "",
        none: "",
      },
    },
    defaultVariants: {
      active: false,
      direction: "none",
    },
  },
);

const rowMoreMenuTriggerVariants = cva(
  "motion-press relative inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-card text-foreground shadow-xs hover:border-border hover:bg-accent",
  {
    variants: {
      open: {
        true: "border-ring bg-accent",
        false: "",
      },
    },
    defaultVariants: {
      open: false,
    },
  },
);

const animatedRowVariants = cva("grid grid-rows-[1fr]", {
  variants: {
    phase: {
      idle: "",
      entering: "animate-row-grow-in",
      exiting: "pointer-events-none animate-row-collapse-out",
    },
  },
  defaultVariants: {
    phase: "idle",
  },
});

const animatedRowInnerVariants = cva("", {
  variants: {
    phase: {
      idle: "",
      entering: "animate-row-slide-in",
      exiting: "animate-row-slide-out",
    },
  },
  defaultVariants: {
    phase: "idle",
  },
});

export function SortableHeader({
  label,
  sortKey,
  sort,
  onSort,
}: {
  label: string;
  sortKey: SortKey;
  sort: SortState;
  onSort: (key: SortKey) => void;
}) {
  const active = sort?.key === sortKey;
  return (
    <button
      type="button"
      aria-label={`Sort by ${label}`}
      onClick={() => onSort(sortKey)}
      className="flex cursor-pointer items-center gap-0.5 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className={cn(sortableHeaderLabelVariants({ active }), "text-body-medium")}>
        {label}
      </span>
      <span className="flex size-6 shrink-0 items-center justify-center">
        <ChevronSortDown
          className={sortableHeaderChevronVariants({
            active,
            direction: active ? (sort?.dir === "asc" ? "asc" : "desc") : "none",
          })}
        />
      </span>
    </button>
  );
}

export function RowActionButton({ icon, label }: { icon: typeof RiDeleteBin6Line; label: string }) {
  return (
    <TooltipTrigger delay={200}>
      <Focusable>
        <IconButton icon={icon} size="small" aria-label={label} />
      </Focusable>
      <Tooltip size="md">{label}</Tooltip>
    </TooltipTrigger>
  );
}

const MORE_MENU_ACTIONS = [
  { icon: RiDownload2Line, label: "Download file" },
  { icon: RiEditLine, label: "Rename" },
  { icon: RiFileCopyLine, label: "Copy link" },
] as const;

/** The "⋮" action: tooltip on hover, contextual menu on click — same recipe
 *  as the customers table's more-menu (trigger styled as a small secondary
 *  IconButton because nesting the real one would nest <button>s). */

export function RowMoreMenu({ name }: { name: string }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dropdown isOpen={isOpen} onOpenChange={setIsOpen}>
      <TooltipTrigger delay={200}>
        <DropdownTrigger
          aria-label={`More actions for ${name}`}
          className={rowMoreMenuTriggerVariants({ open: isOpen })}
        >
          <RiMore2Fill className="size-4 shrink-0" aria-hidden />
        </DropdownTrigger>
        <Tooltip size="md">More actions</Tooltip>
      </TooltipTrigger>
      <DropdownPopover aria-label={`More actions for ${name}`} placement="bottom end" className="w-[200px] p-2">
        <DropdownGroup>
          {MORE_MENU_ACTIONS.map(({ icon: Icon, label }) => (
            <DropdownItem key={label} onSelect={() => setIsOpen(false)} className="px-2 py-1.5">
              <Icon className="size-[18px] shrink-0 text-muted-foreground" aria-hidden />
              <span className="truncate text-body-medium whitespace-nowrap text-foreground">{label}</span>
            </DropdownItem>
          ))}
        </DropdownGroup>
      </DropdownPopover>
    </Dropdown>
  );
}

export type RowAnimationPhase = "idle" | "entering" | "exiting";
export const ROW_EXIT_DURATION_MS = 220;

/** Shared row transition shell. Entry reveals a newly uploaded row from
 *  beneath the header; exit plays the exact structural reverse before the
 *  item is removed from state. */

export function AnimatedRow({
  phase,
  children,
}: {
  phase: RowAnimationPhase;
  children: ReactNode;
}) {
  return (
    <div
      className={animatedRowVariants({ phase })}
    >
      <div className="overflow-hidden">
        <div
          className={cn(animatedRowInnerVariants({ phase }))}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------- page */
